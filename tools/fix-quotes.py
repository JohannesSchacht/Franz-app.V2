"""
Bereinigt typografische Anführungszeichen in topic-hierarchy.json.
Ersetzt alle Unicode-Quotes und stray ASCII-Quotes innerhalb von JSON-String-Werten.
"""
import re
import json

FILE = 'public/data/topic-hierarchy.json'

content = open(FILE, encoding='utf-8').read()

# Schritt 1: Unicode-Anführungszeichen → einfaches Apostroph
for ch in ['\u201e', '\u201c', '\u201d', '\u2018', '\u2019']:
    content = content.replace(ch, "'")

# Schritt 2: Innerhalb von JSON-String-Werten (nach ": ") alle internen "
# durch ' ersetzen. Wir matchen: "description": "...irgendwas..."
# und ersetzen nur die inneren " (nicht die äußeren Delimiter).
def fix_string_value(m):
    key_part = m.group(1)   # z.B. "description": "
    value    = m.group(2)   # der Inhalt des Strings
    end_part = m.group(3)   # das schließende "
    # Alle verbleibenden " im Wert → '
    value = value.replace('"', "'")
    return key_part + value + end_part

# Matcht JSON-String-Werte: "key": "value"
content = re.sub(
    r'(\"(?:id|name|description)\": \")(.*?)(\"[ \t]*\n)',
    fix_string_value,
    content,
    flags=re.DOTALL
)

open(FILE, 'w', encoding='utf-8').write(content)

# Validierung
try:
    json.loads(content)
    print('JSON ist gültig.')
except json.JSONDecodeError as e:
    print(f'Noch Fehler: {e}')
