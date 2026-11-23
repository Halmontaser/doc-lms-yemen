import sys, csv, io, json

with open(r'C:\Users\har\Desktop\الدروس مع المحاكيات.csv', 'rb') as f:
    text = f.read().decode('windows-1256')

reader = csv.reader(io.StringIO(text), delimiter=';')
rows = list(reader)

items = []
for idx, r in enumerate(rows[1:], start=2):
    lesson_str = r[0]
    l_reader = csv.reader(io.StringIO(lesson_str))
    try:
        l_cols = next(l_reader)
    except StopIteration:
        continue
    sims = [c.strip() for c in r[1:] if c.strip()]
    items.append({
        'line': idx,
        'lesson_cols': l_cols,
        'sim_strings': sims
    })

print(json.dumps(items))
