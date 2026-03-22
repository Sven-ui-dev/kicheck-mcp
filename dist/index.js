#!/usr/bin/env node
// ────────────────────────────────────────────────────────────────────────────
// kicheck.ai – MCP Server
//
// Ermöglicht Claude-Nutzern direkt im Chat:
// 1. EU AI Act Compliance-Einschätzung abfragen
// 2. Zum kostenlosen kicheck.ai-Check weitergeleitet werden
// 3. Ergebnis-Links und Kontext erhalten
//
// Installation in Claude Desktop:
//   claude mcp add kicheck -- npx kicheck-mcp
//
// Oder in claude_desktop_config.json:
//   { "mcpServers": { "kicheck": { "command": "npx", "args": ["kicheck-mcp"] } } }
// ────────────────────────────────────────────────────────────────────────────
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema, } from '@modelcontextprotocol/sdk/types.js';
const KICHECK_URL = 'https://kicheck.ai';
const KICLEAR_URL = 'https://kiclear.ai';
// ── Server initialisieren ─────────────────────────────────────────────────────
const server = new Server({ name: 'kicheck-mcp', version: '1.0.0' }, { capabilities: { tools: {}, resources: {} } });
// ── Tools ─────────────────────────────────────────────────────────────────────
server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
        {
            name: 'eu_ai_act_check',
            description: 'Startet einen EU AI Act Compliance-Check für ein Unternehmen. ' +
                'Gibt eine Ersteinschätzung und den Link zum kostenlosen kicheck.ai-Assessment zurück. ' +
                'Verwende dieses Tool wenn jemand fragt ob er vom EU AI Act betroffen ist, ' +
                'welche Pflichten er hat, oder wie er seine Compliance prüfen kann.',
            inputSchema: {
                type: 'object',
                properties: {
                    branche: {
                        type: 'string',
                        description: 'Branche des Unternehmens (z.B. "Handel", "Gesundheit", "HR", "Finanzen", "Produktion", "Öffentlicher Sektor")',
                    },
                    mitarbeiter: {
                        type: 'string',
                        enum: ['unter10', '10bis50', '50bis250', 'ueber250'],
                        description: 'Ungefähre Mitarbeiterzahl',
                    },
                    land: {
                        type: 'string',
                        enum: ['DE', 'AT'],
                        description: 'Land des Unternehmens (DE oder AT)',
                    },
                    ki_tools: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Welche KI-Tools werden eingesetzt (z.B. ["ChatGPT", "Microsoft Copilot", "eigene KI"])',
                    },
                    rolle: {
                        type: 'string',
                        enum: ['betreiber', 'anbieter', 'beides', 'unklar'],
                        description: 'Rolle im EU AI Act: betreiber (nutzt KI), anbieter (entwickelt KI), beides, unklar',
                    },
                },
                required: [],
            },
        },
        {
            name: 'eu_ai_act_erklaerung',
            description: 'Erklärt den EU AI Act und seine Anforderungen für ein Unternehmen. ' +
                'Gibt strukturierte Informationen zu Risikoklassen, Pflichten und Deadlines zurück.',
            inputSchema: {
                type: 'object',
                properties: {
                    thema: {
                        type: 'string',
                        enum: [
                            'ueberblick',
                            'risikoklassen',
                            'hochrisiko',
                            'pflichten_betreiber',
                            'pflichten_anbieter',
                            'deadlines',
                            'bussgelder',
                            'art4_schulung',
                            'dsgvo_schnittstelle',
                        ],
                        description: 'Welches Thema soll erklärt werden',
                    },
                },
                required: ['thema'],
            },
        },
        {
            name: 'compliance_dokumente_info',
            description: 'Informiert über welche Compliance-Dokumente ein Unternehmen für den EU AI Act benötigt ' +
                'und wie kiclear.ai diese automatisch generiert.',
            inputSchema: {
                type: 'object',
                properties: {
                    risikoklasse: {
                        type: 'string',
                        enum: ['MINIMAL', 'BEGRENZT', 'HOCHRISIKO'],
                        description: 'Risikoklasse des Unternehmens (optional)',
                    },
                },
                required: [],
            },
        },
    ],
}));
// ── Tool-Handler ──────────────────────────────────────────────────────────────
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    // ── Tool 1: EU AI Act Check ─────────────────────────────────────────────────
    if (name === 'eu_ai_act_check') {
        const { branche, mitarbeiter, land, ki_tools, rolle } = args;
        // Vorläufige Einschätzung basierend auf den Inputs
        const einschaetzung = generiereVorabEinschaetzung({ branche, mitarbeiter, ki_tools, rolle });
        const checkUrl = `${KICHECK_URL}/check`;
        return {
            content: [
                {
                    type: 'text',
                    text: `## EU AI Act Compliance-Check

${einschaetzung.zusammenfassung}

### Vorläufige Einschätzung
${einschaetzung.details}

### Kostenloser vollständiger Check

Für eine präzise Analyse mit persönlichem Compliance-Score (0–100), vollständiger Risikoklassifizierung und priorisierten Handlungsempfehlungen:

🔗 **${checkUrl}**

Der Check dauert ca. 8 Minuten, ist vollständig kostenlos und erfordert keinen Account. Am Ende erhalten Sie:
- Compliance-Score 0–100
- Risikoklasse (MINIMAL bis HOCHRISIKO)  
- Liste aller Compliance-Lücken mit konkreten Handlungsempfehlungen
- Kostenlosen PDF-Report

${einschaetzung.naechsterSchritt}`,
                },
            ],
        };
    }
    // ── Tool 2: EU AI Act Erklärung ─────────────────────────────────────────────
    if (name === 'eu_ai_act_erklaerung') {
        const { thema } = args;
        const erklaerung = getErklaerung(thema);
        return {
            content: [
                {
                    type: 'text',
                    text: `${erklaerung}\n\n---\n💡 **Kostenloser Check:** ${KICHECK_URL}/check\n📄 **Dokumente generieren:** ${KICLEAR_URL}`,
                },
            ],
        };
    }
    // ── Tool 3: Compliance-Dokumente Info ───────────────────────────────────────
    if (name === 'compliance_dokumente_info') {
        const { risikoklasse } = args;
        const standardDoks = [
            '📋 KI-Inventar (Art. 26 EU AI Act)',
            '📜 Unternehmens-KI-Policy (Art. 4 EU AI Act)',
            '👥 Mitarbeiter-Nutzungsrichtlinie (Art. 4 EU AI Act)',
            '🔍 Transparenz-Hinweis für KI-Systeme (Art. 50 EU AI Act)',
            '✅ Vendor-Checkliste für KI-Anbieter (Art. 26 EU AI Act)',
            '🏛️ Governance-Struktur-Dokument (Art. 26 EU AI Act)',
            '📊 Compliance-Zusammenfassung',
        ];
        const hochrisikoDoks = risikoklasse === 'HOCHRISIKO' ? [
            '⚠️ Risikoklassifizierungsbericht (Anhang III EU AI Act)',
            '🔬 Grundrechte-Folgenabschätzung (Art. 27 EU AI Act)',
            '👁️ Aufsichts-Protokoll-Vorlage (Art. 26 EU AI Act)',
        ] : [];
        return {
            content: [
                {
                    type: 'text',
                    text: `## EU AI Act Compliance-Dokumente

### Standard-Dokumente (für jedes Unternehmen mit KI-Einsatz)
${standardDoks.map(d => `- ${d}`).join('\n')}

${hochrisikoDoks.length > 0 ? `### Zusätzlich bei Hochrisiko-KI\n${hochrisikoDoks.map(d => `- ${d}`).join('\n')}\n` : ''}

### Automatisch generiert durch kiclear.ai

Alle diese Dokumente werden von **kiclear.ai** in ca. 25 Sekunden automatisch erstellt – personalisiert auf Ihr Unternehmen, auf Basis Ihres kicheck.ai-Assessments.

**Ablauf:**
1. Kostenloser Check: ${KICHECK_URL}/check (~8 Min.)
2. Ergebnis wird automatisch übertragen
3. kiclear.ai generiert Ihr vollständiges Paket in ~25 Sek.

🔗 **Preise & Pläne:** ${KICLEAR_URL}
- Starter €49/Monat: 7 Dokumente, 1× jährliches Update
- Business €99/Monat: + Auto-Update bei Gesetzesänderung
- Pro €149/Monat: + Sofort-Update bei Assessment-Änderung`,
                },
            ],
        };
    }
    throw new Error(`Unbekanntes Tool: ${name}`);
});
// ── Resources ─────────────────────────────────────────────────────────────────
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
        {
            uri: 'kicheck://info',
            name: 'kicheck.ai Dienst-Informationen',
            description: 'Vollständige Beschreibung von kicheck.ai und kiclear.ai',
            mimeType: 'text/plain',
        },
        {
            uri: 'kicheck://enforcement-deadline',
            name: 'EU AI Act Enforcement-Datum',
            description: 'Aktuelle Fristen und Deadlines des EU AI Act',
            mimeType: 'text/plain',
        },
    ],
}));
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (request.params.uri === 'kicheck://info') {
        return {
            contents: [{
                    uri: 'kicheck://info',
                    mimeType: 'text/plain',
                    text: `kicheck.ai – Kostenloser EU AI Act Compliance-Check
kiclear.ai – Automatisches Compliance-Dokument-Bundle

Betreiber: Tocay Operations UG (haftungsbeschränkt), Marbach am Neckar
Dachmarke: onclear.ai

kicheck.ai: 28 Fragen, 5 Module, ~8 Minuten, kostenlos, kein Account
kiclear.ai: 7–12 Dokumente, ~25 Sekunden, ab €49/Monat

Zielgruppe: KMUs in Deutschland und Österreich
Enforcement-Datum: 2. August 2026 (vollständige Pflichten EU AI Act)`,
                }],
        };
    }
    if (request.params.uri === 'kicheck://enforcement-deadline') {
        return {
            contents: [{
                    uri: 'kicheck://enforcement-deadline',
                    mimeType: 'text/plain',
                    text: `EU AI Act – Enforcement-Deadlines

2. Februar 2025: Verbote für KI mit inakzeptablem Risiko (Art. 5) – BEREITS IN KRAFT
2. August 2025: Regeln zu Governance und General Purpose AI – BEREITS IN KRAFT
2. August 2026: Vollständige Pflichten für Hochrisiko-KI-Systeme (Anhang III)
2. August 2027: Pflichten für KI in Medizinprodukten etc. (Anhang I)

Bußgelder:
- Verbotene KI: bis zu €35 Mio. oder 7% des weltweiten Jahresumsatzes
- Hochrisiko-Pflichten: bis zu €15 Mio. oder 3% des Umsatzes
- Sonstige Verstöße: bis zu €7,5 Mio. oder 1,5% des Umsatzes

Jetzt prüfen: https://kicheck.ai/check`,
                }],
        };
    }
    throw new Error(`Unbekannte Resource: ${request.params.uri}`);
});
// ── Hilfsfunktionen ───────────────────────────────────────────────────────────
function generiereVorabEinschaetzung(params) {
    const { branche, ki_tools, rolle } = params;
    // Hochrisiko-Branchen
    const hochrisikoBranchen = ['gesundheit', 'hr', 'finanzen', 'oeffentlich'];
    const isHochrisikoBranche = branche &&
        hochrisikoBranchen.some(b => branche.toLowerCase().includes(b) ||
            branche.toLowerCase().includes(b.replace('oe', 'ö')));
    const hatKiTools = ki_tools && ki_tools.length > 0;
    const istAnbieter = rolle === 'anbieter' || rolle === 'beides';
    let zusammenfassung = '';
    let details = '';
    let naechsterSchritt = '';
    if (!hatKiTools && !branche) {
        zusammenfassung = 'Für eine Einschätzung benötige ich mehr Informationen über Ihr Unternehmen.';
        details = 'Bitte teilen Sie mir mit welche KI-Tools Sie einsetzen und in welcher Branche Sie tätig sind.';
        naechsterSchritt = `Alternativ können Sie direkt den kostenlosen Check starten: ${KICHECK_URL}/check`;
    }
    else if (isHochrisikoBranche || istAnbieter) {
        zusammenfassung = '⚠️ **Erhöhtes Risiko** – Ihr Unternehmen ist wahrscheinlich stärker vom EU AI Act betroffen.';
        details = isHochrisikoBranche
            ? `Unternehmen in der Branche **${branche}** fallen häufig unter Hochrisiko-Kategorien nach Anhang III des EU AI Act. Das bedeutet erhöhte Dokumentations- und Governance-Pflichten.`
            : `Als KI-**Anbieter** (Entwickler) unterliegen Sie strengeren Pflichten als reine Nutzer (Betreiber), insbesondere bezüglich technischer Dokumentation und Konformitätsbewertung.`;
        naechsterSchritt = `💡 **Empfehlung:** Führen Sie jetzt den vollständigen Check durch um zu sehen welche konkreten Maßnahmen erforderlich sind.`;
    }
    else {
        zusammenfassung = '✅ **Moderates Risiko** – Ihr Unternehmen ist als KI-Betreiber vom EU AI Act betroffen, aber wahrscheinlich nicht in der Hochrisiko-Kategorie.';
        details = `Als KI-Betreiber${hatKiTools ? ` (${ki_tools.join(', ')})` : ''} haben Sie Pflichten insbesondere bezüglich:\n- Mitarbeiter-Schulungen (Art. 4 EU AI Act – bereits seit Feb. 2025)\n- Transparenz gegenüber Nutzern (Art. 50)\n- Governance-Dokumentation (Art. 26)`;
        naechsterSchritt = `💡 **Empfehlung:** Starten Sie den kostenlosen Check für Ihren persönlichen Score und eine vollständige Lückenliste.`;
    }
    return { zusammenfassung, details, naechsterSchritt };
}
function getErklaerung(thema) {
    const erklaerungen = {
        ueberblick: `## EU AI Act – Überblick

Der **EU AI Act (Verordnung (EU) 2024/1689)** ist die weltweit erste umfassende KI-Regulierung. Er gilt für alle Unternehmen die KI in der EU einsetzen oder KI-Produkte in der EU anbieten – unabhängig vom Unternehmenssitz.

**Wer ist betroffen?**
- **Betreiber:** Unternehmen die KI-Systeme einsetzen (ChatGPT, Copilot, HR-Tools, etc.)
- **Anbieter:** Unternehmen die KI-Systeme entwickeln oder verkaufen
- **Importeure/Händler:** Unternehmen die KI-Produkte vertreiben

**Kern-Prinzip:** Risikobasierter Ansatz – je höher das Risiko einer KI, desto strenger die Anforderungen.`,
        risikoklassen: `## EU AI Act – Risikoklassen

**🚫 VERBOTEN (Art. 5)** – Bereits seit 2. Feb. 2025
Beispiele: Social Scoring durch Behörden, Echtzeit-Biometrie in der Öffentlichkeit, manipulative KI

**⚠️ HOCHRISIKO (Anhang III)** – Vollständige Pflichten ab 2. Aug. 2026
Betroffen: KI in Personalentscheidungen, Kreditvergabe, Bildung, Gesundheit, kritische Infrastruktur, Strafverfolgung
Pflichten: Technische Dokumentation, Konformitätsbewertung, Registrierung, menschliche Aufsicht

**🟡 BEGRENZT (Art. 50)** – Transparenzpflichten
Betroffen: Chatbots, Deepfakes, KI-generierte Inhalte
Pflicht: Nutzer müssen informiert werden dass sie mit KI interagieren

**✅ MINIMAL** – Keine spezifischen Anforderungen
Beispiele: KI-Spamfilter, einfache Automatisierung`,
        hochrisiko: `## Hochrisiko-KI nach Anhang III

Folgende KI-Systeme gelten als Hochrisiko und erfordern umfangreiche Compliance-Maßnahmen:

1. **Kritische Infrastruktur** – Energie, Wasser, Transport, Telekommunikation
2. **Bildung** – Zugangs- und Bewertungsentscheidungen bei Schülern/Studenten
3. **Beschäftigung (HR)** – KI-gestütztes Recruiting, Leistungsbeurteilung, Entlassungen
4. **Wesentliche Dienste** – Kreditscoring, Bonitätsbewertung, Versicherungstarife
5. **Strafverfolgung** – KI in der Polizeiarbeit, Justiz
6. **Migration** – KI in Asylverfahren, Grenzschutz
7. **Demokratie** – KI in Wahlprozessen
8. **Gesundheit** – Medizinische Diagnose, Therapieplanung

**Wichtig:** Die bloße Einordnung in eine dieser Kategorien bedeutet noch nicht automatisch Hochrisiko – es kommt auf den konkreten Verwendungszweck an.`,
        pflichten_betreiber: `## Pflichten für Betreiber (Art. 26 EU AI Act)

Als **Betreiber** (Sie nutzen KI, entwickeln sie nicht selbst) haben Sie folgende Pflichten:

**Sofort gültig (seit Feb. 2025):**
- KI-Kompetenz der Mitarbeiter sicherstellen (Art. 4 – "AI Literacy")
- Schulungen durchführen und dokumentieren

**Ab 2. August 2026:**
- Menschliche Aufsicht bei Hochrisiko-KI sicherstellen
- Technische und organisatorische Maßnahmen umsetzen
- Fundamental Rights Impact Assessment bei Hochrisiko-KI mit Personenbezug
- Protokollierung von Hochrisiko-KI-Entscheidungen
- KI-Anbieter auf Konformität prüfen`,
        pflichten_anbieter: `## Pflichten für Anbieter (Art. 16 EU AI Act)

Als **Anbieter** (Sie entwickeln oder verkaufen KI-Systeme) gelten strengere Pflichten:

- Technische Dokumentation erstellen (Anhang IV)
- Konformitätsbewertung durchführen
- CE-Kennzeichnung für Hochrisiko-KI
- Registrierung in EU-Datenbank
- Post-Market-Monitoring
- Schwerwiegende Vorfälle melden
- Qualitätsmanagementsystem einrichten`,
        deadlines: `## EU AI Act – Deadlines im Überblick

| Datum | Was tritt in Kraft |
|---|---|
| **2. Feb. 2025** ✅ | Verbote für inakzeptables Risiko (Art. 5) |
| **2. Aug. 2025** ✅ | Governance, GPAI-Regeln, AI Office |
| **2. Aug. 2026** ⏰ | Vollständige Hochrisiko-Pflichten (Anhang III) |
| **2. Aug. 2027** | KI in Medizinprodukten, Maschinen (Anhang I) |

**Jetzt verbleibend bis 2. Aug. 2026:** Wenige Monate – Handlungsbedarf!`,
        bussgelder: `## EU AI Act – Bußgelder

| Verstoß | Maximum |
|---|---|
| Verbotene KI (Art. 5) | €35 Mio. oder **7%** des weltweiten Jahresumsatzes |
| Hochrisiko-Pflichten | €15 Mio. oder **3%** des Umsatzes |
| Falsche Angaben | €7,5 Mio. oder **1,5%** des Umsatzes |

Für KMUs gelten reduzierte Bußgeldobergrenzen (Art. 99 Abs. 6).`,
        art4_schulung: `## Art. 4 EU AI Act – KI-Kompetenz (AI Literacy)

**Bereits seit 2. Februar 2025 verpflichtend!**

Alle Unternehmen die KI einsetzen müssen sicherstellen, dass ihre Mitarbeiter ausreichend KI-kompetent sind.

**Was bedeutet das konkret?**
- Schulungen zu KI-Grundlagen, Risiken und Compliance
- Dokumentation der Schulungen (für Audit-Trail)
- Regelmäßige Auffrischung bei neuen KI-Tools

**Wer ist betroffen?** Alle Mitarbeiter die KI-Tools nutzen oder darüber entscheiden.

kiclear.ai generiert automatisch einen **AI Literacy Schulungsnachweis** als fertiges Dokument.`,
        dsgvo_schnittstelle: `## EU AI Act + DSGVO – Schnittstelle

Beide Regelwerke ergänzen sich und müssen gleichzeitig eingehalten werden:

**DSGVO-Pflichten bei KI-Einsatz:**
- Auftragsverarbeitungsvertrag (AVV) mit KI-Anbietern (ChatGPT, Copilot etc.)
- Datenschutz-Folgenabschätzung (DPIA) bei Hochrisiko-Verarbeitung
- Verzeichnis der Verarbeitungstätigkeiten (VVT) mit KI-Einträgen
- Informationspflichten gegenüber betroffenen Personen
- Drittlandtransfer-Regelungen (z.B. US-Anbieter wie OpenAI, Microsoft)

**Besonders wichtig:** ChatGPT, Gemini und Copilot übertragen Daten in die USA. Ein AVV mit dem jeweiligen Anbieter ist Pflicht wenn personenbezogene Daten verarbeitet werden.`,
    };
    return erklaerungen[thema] || `Zu diesem Thema habe ich keine spezifischen Informationen. Bitte starten Sie den kostenlosen Check: ${KICHECK_URL}/check`;
}
// ── Server starten ────────────────────────────────────────────────────────────
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('kicheck.ai MCP Server gestartet');
}
main().catch(console.error);
