import pandas as pd
#python .\verif.py voir nombre de proteines sans ec et go
df = pd.read_csv("protein_data_w_go.tsv", sep="\t", dtype=str).fillna("")

no_ec = df["EC number"].str.strip().eq("")
no_go = df["GO number"].str.strip().eq("")   

neither = df[no_ec & no_go]

print("Sans EC :", no_ec.sum())
print("Sans GO :", no_go.sum())
print("Sans EC ni GO :", len(neither))