import pandas as pd
from pymongo import MongoClient
from neo4j import GraphDatabase
import re
import os
import time
from sklearn.preprocessing import MultiLabelBinarizer
from scipy import sparse
import numpy as np
import heapq


# --- CONFIGURATION ---
MONGO_URI = "mongodb://localhost:27017/"
NEO4J_URI = "bolt://localhost:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "password"

# Variables de contrôle 
RUN_MONGO = False        
RUN_NEO4J_NODES = True   
RUN_NEO4J_EDGES = True   

# --- 1. CHARGEMENT ---
current_dir = os.path.dirname(os.path.abspath(__file__))
file_path = os.path.join(current_dir, '..', 'data', 'protein_data_w_go.tsv')

print(f"Lecture du fichier : {file_path}")
df = pd.read_csv(file_path, sep='\t', dtype=str)  

def clean_list_string(s):
    if pd.isna(s) or str(s).strip() == "":
        return []
    return [x.strip() for x in str(s).split(';') if x.strip()]

def extract_recommended_name(full_name):
    
    if pd.isna(full_name) or str(full_name).strip() == "":
        return ""
    return str(full_name).split("(", 1)[0].strip()

def normalize_key(name: str) -> str:
    """
    Harmonise les clés:
    - minuscules
    - remplace espaces et caractères spéciaux par _
    - supprime doublons de _
    - supprime _ au début/fin
    """
    s = name.strip().lower()
    s = re.sub(r"[^a-z0-9]+", "_", s)
    s = re.sub(r"_+", "_", s).strip("_")
    return s

def is_empty_value(v) -> bool:
    """True si la valeur doit être supprimée du document."""
    if v is None:
        return True

   
    if isinstance(v, list):
        return len(v) == 0

    
    if isinstance(v, str):
        return v.strip() == ""

    
    try:
        return pd.isna(v)
    except Exception:
        return False

GO_ID_RE = re.compile(r"^(?:GO:)?(\d+)$")

def normalize_go_id(x: str) -> str | None:
    """
    Normalise:
    - '5562' -> '0005562'
    - '0005562' -> '0005562'
    - 'GO:5562' -> '0005562'
    - 'GO:0005562' -> '0005562'
    Retourne None si ce n'est pas un GO valide.
    """
    if x is None:
        return None

    s = str(x).strip()
    if s == "":
        return None

    m = GO_ID_RE.match(s)
    if not m:
        return None

    num = m.group(1)

    
    if len(num) > 7:
        return None

    return num.zfill(7)

def clean_go_list(s):
    raw = clean_list_string(s)
    out = []
    for x in raw:
        gx = normalize_go_id(x)
        if gx is not None:
            out.append(gx)

    
    seen = set()
    res = []
    for g in out:
        if g not in seen:
            seen.add(g)
            res.append(g)
    return res

entry_series = df["Entry"].astype(str)


df["interpro_list"] = df["InterPro"].apply(clean_list_string) if "InterPro" in df.columns else [[]] * len(df)
df["ec_numbers"] = df["EC number"].apply(clean_list_string) if "EC number" in df.columns else [[]] * len(df)
df["go_numbers"] = df["GO number"].apply(clean_go_list) if "GO number" in df.columns else [[]] * len(df)

if "Protein names" in df.columns:
    df["protein_full_name"] = df["Protein names"].fillna("")
    df["protein_recommended_name"] = df["Protein names"].apply(extract_recommended_name)
else:
    df["protein_full_name"] = ""
    df["protein_recommended_name"] = ""


cols_to_drop = [c for c in ["InterPro", "Entry", "EC number", "GO number", "Protein names"] if c in df.columns]
df.drop(columns=cols_to_drop, inplace=True)


df.rename(columns={c: normalize_key(c) for c in df.columns}, inplace=True)


records = []
for row_dict, entry in zip(df.to_dict("records"), entry_series):
    doc = {"_id": entry}

    for k, v in row_dict.items():
        if not is_empty_value(v):
            doc[k] = v

    records.append(doc)

# --- 2. MONGODB ---
if RUN_MONGO:
    print("Insertion dans MongoDB...")
    client = MongoClient(MONGO_URI)
    col = client['protein_project']['proteins']
    try:
        col.insert_many(records, ordered=False)
        print(f"Succès : {len(records)} documents insérés.") # on doit avoir 85979 documents
    except Exception as e:
        if "duplicate key" in str(e): print("Note : Documents déjà présents (Ignoré).")
        else: print(f"Erreur Mongo : {e}")

# --- 3. NEO4J ---
driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
with driver.session() as session:
    session.run("CREATE INDEX protein_id_index IF NOT EXISTS FOR (p:Protein) ON (p.id)")
    
def create_nodes_batch(tx, batch):
    query = """
    UNWIND $batch AS row
    MERGE (p:Protein {id: row._id})
    SET p.entry_name = row.entry_name,
        p.protein_recommended_name = row.protein_recommended_name
    """
    tx.run(query, batch=batch)

def create_edges_batch(tx, batch):
    query = """
    UNWIND $batch AS row
    MATCH (a:Protein {id: row.p1})
    MATCH (b:Protein {id: row.p2})
    MERGE (a)-[r:SIMILAR_TO]-(b)
    SET r.weight = row.weight,
        r.method = 'Jaccard'
    """
    tx.run(query, batch=batch)

if RUN_NEO4J_NODES:
    print("Création des nœuds dans Neo4j...")
    with driver.session() as session:
        batch_size = 2000
        for i in range(0, len(records), batch_size):
            batch = records[i:i+batch_size]
            session.execute_write(create_nodes_batch, batch)
            if i % 10000 == 0:
                print(f"   {i} nœuds...")

if RUN_NEO4J_EDGES:
    print("Calcul des similarités (Méthode Matricielle Sparse)...")
    start_time = time.time()

   
    entry_ids = [r["_id"] for r in records]
    domains = [r.get("interpro_list", []) for r in records]  

    mlb = MultiLabelBinarizer(sparse_output=True)
    M = mlb.fit_transform(domains)

    if M.shape[1] == 0:
        print("Aucun domaine InterPro trouvé (toutes les listes sont vides). Pas d'arêtes à créer.")
    else:
        intersection_matrix = M @ M.T
        intersection_matrix = sparse.tril(intersection_matrix, k=-1)
        coo = intersection_matrix.tocoo()
        domain_counts = np.array(M.sum(axis=1)).flatten()

        JACCARD_THRESHOLD = 0.4
        print(f"   Filtrage des relations (Jaccard >= {JACCARD_THRESHOLD})...")
        edges_to_create = []

        count = 0
        kept = 0
        for i, j, inter in zip(coo.row, coo.col, coo.data):
            union = domain_counts[i] + domain_counts[j] - inter
            if union > 0:
                jaccard = inter / union
                if jaccard >= JACCARD_THRESHOLD:
                    edges_to_create.append({
                        "p1": entry_ids[i],
                        "p2": entry_ids[j],
                        "weight": float(jaccard)
                    })
                    kept += 1

            count += 1
            if count % 10_000_000 == 0:
                print(f"   ... {count} paires analysées | {kept} gardées")

        print(f"   Génération terminée. {len(edges_to_create)} relations qualifiées (>= {JACCARD_THRESHOLD}).")

        print("Création de l'index sur Protein(id)...")
        with driver.session() as session:
            session.run("CREATE INDEX protein_id_index IF NOT EXISTS FOR (p:Protein) ON (p.id)")

        print("Insertion des relations dans Neo4j...")
        with driver.session() as session:
            batch_size = 10000
            total = len(edges_to_create)
            for k in range(0, total, batch_size):
                batch = edges_to_create[k:k + batch_size]
                session.execute_write(create_edges_batch, batch)
                if k % 50000 == 0:
                    print(f"   {k}/{total} relations insérées ({(k/total)*100:.1f}%)")

    print(f"Terminé en {time.time() - start_time:.2f} secondes.")

driver.close()