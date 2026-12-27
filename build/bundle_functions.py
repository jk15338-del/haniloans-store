# Makes one self-contained file per server function, for pasting into the Supabase dashboard editor.
import os, re
F = "/home/claude/haniloans-store/supabase/functions"
OUT = "/home/claude/haniloans-store/supabase/dashboard"
os.makedirs(OUT, exist_ok=True)
common = open(f"{F}/_shared/common.ts").read()
for name in ["create-order", "verify-payment", "razorpay-webhook", "download", "audio-url", "wa-notify", "wa-webhook"]:
    src = open(f"{F}/{name}/index.ts").read()
    src = re.sub(r'^import \{[^}]*\} from "\.\./_shared/common\.ts";\n', "", src, flags=re.M)
    imports, body = [], []
    for part in (common, src):
        for line in part.splitlines():
            (imports if line.startswith("import ") else body).append(line)
    seen, imp = set(), []
    for l in imports:
        if l not in seen: seen.add(l); imp.append(l)
    head = f"// HANI Loans Books – function \"{name}\" (single file for the Supabase dashboard). Generated from supabase/functions.\n"
    open(f"{OUT}/{name}.ts", "w").write(head + "\n".join(imp) + "\n" + "\n".join(body) + "\n")
    print(name, len(open(f"{OUT}/{name}.ts").read()))
