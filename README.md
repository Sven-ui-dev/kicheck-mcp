# kicheck-mcp

> MCP Server für kicheck.ai – EU AI Act Compliance Check

Ermöglicht Claude direkt im Chat EU AI Act Compliance-Fragen zu beantworten und Nutzer zum kostenlosen kicheck.ai-Check zu lotsen.

## Installation

### In Claude Desktop

Füge in `claude_desktop_config.json` ein:

```json
{
  "mcpServers": {
    "kicheck": {
      "command": "npx",
      "args": ["kicheck-mcp"]
    }
  }
}
```

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`  
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

### In Claude Code

```bash
claude mcp add kicheck -- npx kicheck-mcp
```

## Was der MCP-Server kann

Wenn ein Nutzer Claude fragt:
- „Bin ich vom EU AI Act betroffen?"
- „Welche KI-Dokumente brauche ich?"
- „EU AI Act Compliance-Check"
- „Art. 4 Schulungspflicht – was muss ich tun?"

... antwortet Claude mit einer Ersteinschätzung und einem direkten Link zu `kicheck.ai/check`.

## Tools

### `eu_ai_act_check`
Gibt eine Voreinschätzung basierend auf Branche, KI-Tools und Rolle + Link zu kicheck.ai.

### `eu_ai_act_erklaerung`
Erklärt spezifische EU AI Act Themen:
- `ueberblick` – Was ist der EU AI Act?
- `risikoklassen` – MINIMAL bis VERBOTEN
- `hochrisiko` – Anhang III Kategorien
- `pflichten_betreiber` – Art. 26 Pflichten
- `pflichten_anbieter` – Art. 16 Pflichten
- `deadlines` – Alle Enforcement-Daten
- `bussgelder` – Strafrahmen
- `art4_schulung` – KI-Kompetenzpflicht
- `dsgvo_schnittstelle` – DSGVO + EU AI Act

### `compliance_dokumente_info`
Zeigt welche Dokumente ein Unternehmen benötigt und wie kiclear.ai sie generiert.

## Resources

- `kicheck://info` – Dienst-Informationen
- `kicheck://enforcement-deadline` – Aktuelle Deadlines

## Betreiber

Tocay Operations UG (haftungsbeschränkt) · Marbach am Neckar · onclear.ai
