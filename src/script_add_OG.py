# script_add_GO.py
# python .\script_add_OG.py ..\data\protein_data.tsv ..\data\protein_data_w_go.tsv

import sys
import time
from collections import defaultdict

import pandas as pd
import requests

UNIPROT_SEARCH_URL = "https://rest.uniprot.org/uniprotkb/search"


def chunked(lst, n):
    for i in range(0, len(lst), n):
        yield lst[i:i + n]


def fetch_go_for_accessions(accessions, batch_size=30, timeout=60):
    """
    accession -> set(GO numbers without 'GO:')
    """
    acc_to_gos = defaultdict(set)
    session = requests.Session()

    total_batches = (len(accessions) + batch_size - 1) // batch_size
    print(f"[INFO] Will query UniProt in {total_batches} batches of {batch_size}", flush=True)

    for batch_i, batch in enumerate(chunked(accessions, batch_size), start=1):
        query = "accession:(" + " OR ".join(batch) + ")"
        params = {
            "query": query,
            "format": "tsv",
            "fields": "accession,go_id",
            "size": 500,  
        }

        
        for attempt in range(1, 6):
            try:
                r = session.get(UNIPROT_SEARCH_URL, params=params, timeout=timeout)

                if r.status_code == 429:
                    wait = min(10, 1.7 ** attempt)
                    print(f"[WARN] 429 rate limit. Sleep {wait:.1f}s (attempt {attempt})", flush=True)
                    time.sleep(wait)
                    continue

                r.raise_for_status()

                lines = r.text.splitlines()
                if len(lines) <= 1:
                    break

                header = lines[0].split("\t")
                acc_idx = header.index("Entry") if "Entry" in header else header.index("accession")

                if "Gene Ontology IDs" in header:
                    go_idx = header.index("Gene Ontology IDs")
                elif "go_id" in header:
                    go_idx = header.index("go_id")
                else:
                    go_idx = None

                for row in lines[1:]:
                    cols = row.split("\t")
                    if len(cols) <= acc_idx:
                        continue
                    acc = cols[acc_idx].strip()
                    if not acc or go_idx is None or len(cols) <= go_idx:
                        continue

                    go_field = cols[go_idx].strip()
                    if not go_field:
                        continue

                    parts = [p.strip() for p in go_field.replace(",", ";").split(";")]
                    for p in parts:
                        if p.startswith("GO:"):
                            acc_to_gos[acc].add(p.split("GO:", 1)[1].strip())

                break  

            except Exception as e:
                if attempt == 5:
                    print(f"[WARN] batch {batch_i}/{total_batches} failed: {e}", flush=True)
                time.sleep(min(10, 1.7 ** attempt))

        if batch_i == 1 or batch_i % 25 == 0 or batch_i == total_batches:
            print(f"[INFO] progress {batch_i}/{total_batches} | mapped {len(acc_to_gos)} accessions", flush=True)

        time.sleep(0.05)

    return {acc: sorted(gos) for acc, gos in acc_to_gos.items()}


def main(input_tsv, output_tsv, entry_col="Entry", new_col="GO number"):
    print("[INFO] Starting script_add_GO.py", flush=True)
    print(f"[INFO] Input : {input_tsv}", flush=True)
    print(f"[INFO] Output: {output_tsv}", flush=True)

    df = pd.read_csv(input_tsv, sep="\t", dtype=str).fillna("")
    if entry_col not in df.columns:
        raise ValueError(f"Missing column '{entry_col}'. Found: {list(df.columns)}")

    accessions = sorted({x.strip() for x in df[entry_col].tolist() if x.strip()})
    print(f"[INFO] Unique accessions: {len(accessions)}", flush=True)

    acc_to_gos = fetch_go_for_accessions(accessions, batch_size=30)

    df[new_col] = df[entry_col].apply(lambda a: "; ".join(acc_to_gos.get(a.strip(), [])))
    df.to_csv(output_tsv, sep="\t", index=False)
    print("[INFO] Done ✅", flush=True)


if __name__ == "__main__":
    try:
        if len(sys.argv) < 3:
            print("Usage: python -u script_add_GO.py input.tsv output.tsv", flush=True)
            sys.exit(1)

        main(sys.argv[1], sys.argv[2])

    except Exception as e:
        print(f"[FATAL] {e}", flush=True)
        raise
