<img src="docs/assets/icon.png" alt="Logo des MantisBT MCP Servers" width="120" align="right">

# MantisBT MCP Server

[![npm version](https://img.shields.io/npm/v/@dpesch/mantisbt-mcp-server)](https://www.npmjs.com/package/@dpesch/mantisbt-mcp-server)
[![license](https://img.shields.io/npm/l/@dpesch/mantisbt-mcp-server)](LICENSE)
[![MCP compatible](https://img.shields.io/badge/MCP-compatible-green.svg?style=flat-square)](https://modelcontextprotocol.io/)

[English](README.md) · **Deutsch**

Ein [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) Server, der die [MantisBT REST API](https://documenter.getpostman.com/view/29959/mantis-bug-tracker-rest-api) in Claude Code und andere MCP-fähige Clients integriert. Issues lesen, erstellen und bearbeiten – direkt aus dem Editor heraus.

## Voraussetzungen

+ Node.js ≥ 22
+ MantisBT-Installation mit aktivierter REST-API (ab Version 2.23); einige Tools erfordern MantisBT 2.29+ (`update_issue` mit `move_to_project`, `delete_file`, Kategorien und Custom Fields in `update_project`, `remove_project_items`) – ab 2.29 sendet der Server den API-Token als `Authorization: Bearer`
+ MantisBT API-Token (unter *Mein Konto → API-Token* erstellen)

## Installation

**Via npx (empfohlen):**

In `~/.claude/claude_desktop_config.json` (Claude Desktop) oder der lokalen
`claude_desktop_config.json` (Claude Code) eintragen:

```json
{
  "mcpServers": {
    "mantisbt": {
      "command": "npx",
      "args": ["-y", "@dpesch/mantisbt-mcp-server"],
      "env": {
        "MANTIS_BASE_URL": "https://deine-mantis-instanz.example.com/api/rest",
        "MANTIS_API_KEY": "dein-api-token",
        "MANTIS_UPLOAD_DIR": "/pfad/zu/mantis-uploads"
      }
    }
  }
}
```

**Lokaler Build:**

```bash
git clone https://codeberg.org/dpesch/mantisbt-mcp-server
cd mantisbt-mcp-server
npm run init
npm run build
```

```json
{
  "mcpServers": {
    "mantisbt": {
      "command": "node",
      "args": ["/pfad/zum/mantisbt-mcp-server/dist/index.js"],
      "env": {
        "MANTIS_BASE_URL": "https://deine-mantis-instanz.example.com/api/rest",
        "MANTIS_API_KEY": "dein-api-token",
        "MANTIS_UPLOAD_DIR": "/pfad/zu/mantis-uploads"
      }
    }
  }
}
```

`MANTIS_UPLOAD_DIR` ist optional, wird aber **auch im stdio-Modus empfohlen**: Die Variable beschränkt `upload_file` auf Dateien in diesem Verzeichnis, sodass eine Prompt Injection im Tickettext das Modell nicht dazu bringen kann, beliebige lokale Dateien anzuhängen. Ohne sie kann `file_path` jede Datei lesen, die der Server-Prozess lesen darf. Ab 2.0.0 ist `file_path` deaktiviert, solange die Variable nicht gesetzt ist. Siehe [Sicherheitshinweise](#sicherheitshinweise).

## Konfiguration

### Umgebungsvariablen

| Variable | Pflicht | Standard | Beschreibung |
|---|---|---|---|
| `MANTIS_BASE_URL` | ✅ | – | Basis-URL der MantisBT-Installation. Beide Formate werden akzeptiert: `https://deine-mantis-instanz.example.com` und `https://deine-mantis-instanz.example.com/api/rest` – das `/api/rest`-Suffix wird automatisch normalisiert. |
| `MANTIS_API_KEY` | ✅ (stdio) | – | API-Token für die Authentifizierung. Pflicht im `stdio`-Modus; optional im `http`-Modus, wenn Clients ihren eigenen Token per `X-Mantis-Api-Key` (mit `MCP_HTTP_TOKEN`) oder per `Authorization: Bearer <token>` / `X-Mantis-Api-Key` (mit `MCP_HTTP_AUTH_MODE=mantis-key`) mitsenden. Wird im `mantis-key`-Modus nicht für Anfragen verwendet – jeder Aufruf läuft mit dem eigenen Key des Aufrufers. |
| `MANTIS_USE_INDEX_PHP` | – | auto | Auf `true` setzen, wenn URL-Rewriting nicht verfügbar ist – REST-Anfragen verwenden dann `/api/rest/index.php/` statt `/api/rest/`. Wird automatisch erkannt, wenn `MANTIS_BASE_URL` auf `/api/rest/index.php` endet; ein explizit gesetzter Wert hat immer Vorrang. Siehe [Cookbook](docs/cookbook.de.md#installation-ohne-url-rewriting-anbinden). |
| `MANTIS_CACHE_DIR` | – | `~/.cache/mantisbt-mcp` | Basisverzeichnis für den Metadaten-Cache. Jede MantisBT-Instanz und jedes Konto (Basis-URL plus API-Key) bekommt ein eigenes Unterverzeichnis aus Hostname und Hash; der Server gibt dessen Pfad beim Start aus |
| `MANTIS_CACHE_TTL` | – | `3600` | Cache-Lebensdauer in Sekunden |
| `TRANSPORT` | – | `stdio` | Transport-Modus: `stdio` oder `http` |
| `PORT` | – | `3000` | Port für HTTP-Modus |
| `MCP_HTTP_HOST` | – | `127.0.0.1` | Bind-Adresse für HTTP-Modus; standardmäßig horcht der Server nur auf localhost. Für Remote-Zugriff `0.0.0.0` setzen. Das Docker-Setup setzt sie im Container bereits auf `0.0.0.0` – von wo der veröffentlichte Port auf dem Host erreichbar ist, steuert `HOST_IP` (Standard `127.0.0.1`) in `docker/.env`. |
| `MCP_HTTP_AUTH_MODE` | – | `token` | HTTP-Authentifizierungsmodus: `token` (Standard, erfordert `MCP_HTTP_TOKEN` als striktes Gate; Clients können zusätzlich `X-Mantis-Api-Key` senden) oder `mantis-key` (Opt-in-Mehrbenutzermodus, bei dem Clients ihren eigenen MantisBT-API-Key direkt per `Authorization: Bearer <key>` oder `X-Mantis-Api-Key` senden; sind beide gesetzt, gewinnt `X-Mantis-Api-Key`). Im stdio-Modus ohne Bedeutung. |
| `MCP_HTTP_TOKEN` | ✅ (`token`-Modus) | – | Bearer-Token für den `/mcp`-Endpunkt (`Authorization: Bearer <token>`). **Pflicht bei `MCP_HTTP_AUTH_MODE=token`** (Standard) – der Server startet ohne diesen Wert nicht. Im `mantis-key`- und `stdio`-Modus ohne Bedeutung; im `mantis-key`-Modus warnt der Server beim Start, wenn er noch gesetzt ist. `/health` ist immer öffentlich. |
| `MCP_HTTP_MAX_BODY_SIZE` | – | `67108864` (64 MB) | Größter angenommener Request-Body für `/mcp` in Bytes; größere bekommen `413 Payload Too Large`. Leer oder nicht gesetzt gilt der Standardwert; im HTTP-Modus muss jeder andere Wert eine positive ganze Zahl sein, sonst startet der Server nicht. Im stdio-Modus ohne Bedeutung. |
| `MANTIS_SEARCH_ENABLED` | – | `false` | Auf `true` setzen, um die semantische Suche zu aktivieren |
| `MANTIS_SEARCH_BACKEND` | – | `vectra` | Vektorspeicher: `vectra` (reines JS) oder `sqlite-vec` (manuelle Installation erforderlich) |
| `MANTIS_SEARCH_DIR` | – | `{MANTIS_CACHE_DIR}/<instanz>/search` | Basisverzeichnis für den Suchindex; auch ein ausdrücklich gesetzter Wert bekommt ein Unterverzeichnis pro Instanz und Konto (`{MANTIS_SEARCH_DIR}/<instanz>`) |
| `MANTIS_SEARCH_MODEL` | – | `Xenova/paraphrase-multilingual-MiniLM-L12-v2` | Embedding-Modell (wird beim ersten Start einmalig heruntergeladen, ~80 MB). Nach einem Wechsel baut der nächste Sync den Index von selbst neu auf. |
| `MANTIS_SEARCH_THREADS` | – | `1` | Anzahl der ONNX-Intra-Op-Threads für das Embedding-Modell. Standard ist 1, um CPU-Sättigung auf Mehrkernsystemen und in WSL zu verhindern. Auf Rechnern mit 4 oder mehr Kernen ist `4` ein guter Wert: Ein vollständiger Neuaufbau von 7.700 Issues dauerte damit 160 s statt 377 s mit 1 Thread. Die Einstellung beschleunigt vor allem das Indexieren; eine Suchanfrage ist ein einzelner kurzer Text und profitiert kaum. |
| `MANTIS_UPLOAD_DIR` | – | – | Schränkt den `file_path` von `upload_file` auf dieses Verzeichnis ein (Pfad-Traversal via `../` und symbolische Links, die nach außen führen, werden blockiert; das Verzeichnis sollte für weniger vertrauenswürdige Nutzer nicht beschreibbar sein, denn ein Link, der zwischen Prüfung und Lesen ausgetauscht wird, fällt nicht auf). Im **stdio-Modus** ist `file_path` ohne diese Variable unbeschränkt – **das Setzen wird auch im stdio-Modus empfohlen** (siehe [Sicherheitshinweise](#sicherheitshinweise)); ab 2.0.0 ist `file_path` auch im stdio-Modus deaktiviert, solange sie nicht gesetzt ist. Im **HTTP-Modus** liest `file_path` aus dem Dateisystem des Servers und ist deshalb **deaktiviert, sofern diese Variable nicht gesetzt ist** – HTTP-Clients sollten stattdessen den Parameter `content` (Base64) verwenden. Für Anfragen mit eigenem MantisBT-Key bleibt `file_path` auch dann deaktiviert, weil sich alle Aufrufer das Verzeichnis teilen. |
| `MANTIS_TOOLSETS` | – | – (alle) | Kommagetrennte Liste der anzubietenden Tool-Gruppen: `issues`, `notes`, `links`, `files`, `projects`, `versions`, `meta`, `search` (Groß-/Kleinschreibung egal). Nicht gesetzt oder leer bedeutet alle Gruppen. Die Gruppe `search` erfordert zusätzlich `MANTIS_SEARCH_ENABLED=true`; ohne die Gruppe wird das Such-Modul gar nicht gestartet. Ein unbekannter Gruppenname stoppt den Server beim Start mit einer Meldung, die die gültigen Namen auflistet. Siehe [Angebotene Tools einschränken](#angebotene-tools-einschränken) und das [Cookbook](docs/cookbook.de.md#nur-bestimmte-tool-gruppen-anbieten). |
| `MANTIS_DISABLE_DESTRUCTIVE` | – | `false` | Auf `true` setzen, um alle destruktiven Tools auszublenden – `delete_issue`, `delete_note`, `delete_file`, `delete_version`, `remove_project_items`, `remove_relationship`, `remove_monitor` – unabhängig von den aktiven Gruppen. Ausgeblendete Tools werden nicht aufgelistet und liefern »Tool … not found«, wenn sie aufgerufen werden. `update_issue` lehnt dann auch `remove_monitors` ab. |
| `MANTIS_CREATE_PROJECT` | – | `false` | Auf `true` setzen, um `create_project` anzubieten. Zusätzlich muss MantisBT dem Konto das Anlegen erlauben, standardmäßig dürfen das nur Administratoren. Wie es sich für ein einzelnes Konto freigeben lässt, steht im [Cookbook](docs/cookbook.de.md#einem-einzelnen-konto-das-anlegen-von-projekten-erlauben). |
| `MANTIS_STATUS_AUTOMATION` | – | `true` | `update_issue` passt Status und Lösung an wie die Weboberfläche von MantisBT: Zuweisen setzt ein Issue auf »zugewiesen«, Erledigen ergänzt eine fehlende Lösung, Wiedereröffnen setzt »wiedereröffnet«. Mit `false` werden genau die übergebenen Felder gesendet. Siehe [Cookbook](docs/cookbook.de.md#statuswechsel-wie-in-der-weboberfläche). |

**»Missing required MantisBT configuration«, obwohl die Variablen gesetzt sind?** MCP-Clients mit grafischer Oberfläche lesen Shell-Dateien wie `.bashrc` oder `.zshrc` nicht, dort exportierte Variablen erreichen den Server also nie. Die Werte gehören in den `env`-Block der MCP-Konfiguration des Clients (siehe [Installation](#installation)), danach den Client neu starten.

### Angebotene Tools einschränken

Zwei Umgebungsvariablen reduzieren die dem Modell angebotene Tool-Oberfläche – sinnvoll, um den Kontext des Modells kürzer zu halten und versehentliche destruktive Operationen zu verhindern:

+ **`MANTIS_TOOLSETS`** – nur die aufgelisteten Gruppen einbinden (kommagetrennt, Groß-/Kleinschreibung egal)
+ **`MANTIS_DISABLE_DESTRUCTIVE=true`** – zusätzlich `delete_file`, `delete_issue`, `delete_note`, `delete_version`, `remove_project_items`, `remove_relationship` und `remove_monitor` ausblenden, unabhängig von den aktiven Gruppen

Ausgeblendete Tools werden nicht aufgelistet und liefern »Tool … not found«, wenn sie aufgerufen werden.

| Gruppe | Tools |
|---|---|
| `issues` | `get_issue`, `list_issues`, `create_issue`, `update_issue`, `delete_issue`¹, `get_issues`†, `list_notes`†, `list_issue_files`†, `add_monitor`†, `remove_monitor`†¹ |
| `notes` | `add_note`, `delete_note`¹ |
| `links` | `add_relationship`, `remove_relationship`¹, `list_tags`, `attach_tags`†, `detach_tag`† |
| `files` | `upload_file`, `delete_file`¹ |
| `projects` | `list_projects`, `get_project`, `create_project`³, `update_project`, `remove_project_items`¹, `list_filters`, `get_project_categories`†, `get_project_users`†, `get_project_versions`†, `find_project_member`† |
| `versions` | `create_version`, `update_version`, `delete_version`¹, `release_version`† |
| `meta` | `get_metadata`, `get_issue_schema`, `get_config`, `get_version`, `get_current_user`, `get_metadata_full`†, `sync_metadata`†, `get_search_index_status`† ², `get_issue_fields`†, `get_issue_enums`†, `get_mcp_version`†, `get_mantis_version`†, `list_languages`† |
| `search` | `search_issues`, `rebuild_search_index` ² |

¹ wird von `MANTIS_DISABLE_DESTRUCTIVE=true` ausgeblendet · † veraltet, wird in 2.0.0 entfernt · ² erfordert zusätzlich `MANTIS_SEARCH_ENABLED=true`; ohne die Gruppe `search` wird das Such-Modul gar nicht gestartet · ³ nur mit `MANTIS_CREATE_PROJECT=true`

Veraltete Tools gehören zur gleichen Gruppe wie ihr Ersatz – eine Gruppe zu deaktivieren blendet sowohl den alten als auch den neuen Namen aus. Ausnahme: `attach_tags` und `detach_tag` bleiben bis zu ihrer Entfernung in `links`, `update_issue` mit `add_tags` / `remove_tags` gehört dagegen zu `issues`.

**Beispiel A – Triage-Setup** (Issues, Notizen und Metadaten; keine destruktiven Operationen):

```json
{
  "mcpServers": {
    "mantisbt": {
      "command": "npx",
      "args": ["-y", "@dpesch/mantisbt-mcp-server"],
      "env": {
        "MANTIS_BASE_URL": "https://deine-mantis-instanz.example.com/api/rest",
        "MANTIS_API_KEY": "dein-api-token",
        "MANTIS_TOOLSETS": "issues,notes,meta",
        "MANTIS_DISABLE_DESTRUCTIVE": "true"
      }
    }
  }
}
```

**Beispiel B – alle Gruppen, nur Löschschutz** (37 von 44 Standard-Tools):

```json
{
  "mcpServers": {
    "mantisbt": {
      "command": "npx",
      "args": ["-y", "@dpesch/mantisbt-mcp-server"],
      "env": {
        "MANTIS_BASE_URL": "https://deine-mantis-instanz.example.com/api/rest",
        "MANTIS_API_KEY": "dein-api-token",
        "MANTIS_DISABLE_DESTRUCTIVE": "true"
      }
    }
  }
}
```

## Verfügbare Tools

### Issues

| Tool | Beschreibung |
|---|---|
| `get_issue` | Ein Issue per `issue_id` oder mehrere per `issue_ids` (1–50) in einem Aufruf abrufen – genau eines von beiden angeben (die bisherigen `id` / `ids` funktionieren weiter, sind aber veraltet und werden in 2.0.0 entfernt); mit `issue_ids` lautet die Antwort `{ issues, requested, found, failed }`, fehlende oder nicht zugängliche IDs liefern `null` an ihrer Position; optionales `select` zur Feldauswahl; `file_id` (nur mit `issue_id`) liest einen Anhang: Bilder (PNG, JPEG, GIF, WebP) bis 2 MB als Bild, Textdateien bis 100 KB als Text, alles andere nur als Metadaten |
| `get_issues` | **Veraltet:** stattdessen `get_issue` mit `issue_ids` verwenden – wird in 2.0.0 entfernt |
| `list_issues` | Issues nach Projekt, Status, Autor u.v.m. filtern; optionales `select` für Feldprojektion und `status` für clientseitige Statusfilterung – kanonische englische Statusnamen (z.B. `"new"`, `"resolved"`) werden per ID abgeglichen und funktionieren damit sprachunabhängig auf lokalisierten Installationen; `group_by` (`"status"`, `"handler"`, `"priority"`, `"category"`) liefert statt einer Issue-Liste Zählwerte pro Gruppe – alle Filter greifen weiterhin, `page`, `page_size`, `select`, `sort` und `direction` werden ignoriert; `sort` und `direction` ordnen alle passenden Issues, z. B. das älteste offene Issue zuerst |
| `create_issue` | Neues Issue anlegen; `severity` und `priority` müssen kanonische englische Namen sein (z.B. `minor`, `major`, `normal`, `high`) – `get_issue_schema` aufrufen, um alle gültigen Werte und deren lokalisierte Bezeichnungen zu sehen; optionaler `handler`-Parameter akzeptiert einen Benutzernamen als Alternative zu `handler_id` (wird gegen die Projektmitglieder aufgelöst); optionales `custom_fields` zum Setzen benutzerdefinierter Felder; `response: "short"` liefert statt des ganzen Issues nur dessen Kernfelder (Standard `"full"`, ab 2.0.0 `"short"`) |
| `update_issue` | Bestehendes Issue per `issue_id` bearbeiten (das bisherige `id` funktioniert weiter, ist aber veraltet und wird in 2.0.0 entfernt; die Zusammenfassung muss einzeilig sein und darf höchstens 128 Zeichen haben; ein Statuswechsel außerhalb des MantisBT-Workflows wird mit den erlaubten nächsten Status abgelehnt); Enum-Felder (`status`, `priority`, `severity`, `resolution`, `reproducibility`) akzeptieren kanonische englische Namen, lokalisierte Namen oder numerische IDs – der Server löst Namen automatisch zu IDs auf; unterstützt `custom_fields` sowie einen optionalen `note`-Parameter, der im selben Aufruf eine Notiz anhängt; `fields` darf entfallen, wenn nur `move_to_project`, `add_monitors`, `remove_monitors`, `add_tags`, `remove_tags` oder `note` angegeben werden; `add_tags` / `remove_tags` (Arrays aus `{ id }` oder `{ name }`) hängen Tags an und entfernen sie; `move_to_project` (`{ id }` oder `{ name }`, MantisBT 2.29+) verschiebt das Issue vor allen anderen Schritten in ein anderes Projekt; mit `add_monitors` / `remove_monitors` (Arrays von Login-Namen) können Beobachter hinzugefügt oder entfernt werden – die Antwort enthält einen `monitors`-Schlüssel mit der aktuellen und der geänderten Beobachterliste; mit `fields.notes` lassen sich bestehende Notizen per ID bearbeiten (Notiz-ID aus `get_issue`); `response: "short"` liefert statt des ganzen Issues mit Notizen und Historie nur die Kernfelder und die geänderten Felder (Standard `"full"`, ab 2.0.0 `"short"`) |
| `delete_issue` | Issue per `issue_id` löschen (das bisherige `id` funktioniert weiter, ist aber veraltet und wird in 2.0.0 entfernt) |

### Notizen

| Tool | Beschreibung |
|---|---|
| `list_notes` | **Veraltet:** stattdessen `get_issue` mit `select: "notes"` verwenden – wird in 2.0.0 entfernt |
| `add_note` | Notiz zu einem Issue hinzufügen; optionales `files` hängt Screenshots, Logs oder andere Dateien direkt an die Notiz (gleiche Regeln für `file_path`/`content` wie bei `upload_file`) |
| `delete_note` | Notiz löschen |

### Anhänge

| Tool | Beschreibung |
|---|---|
| `list_issue_files` | **Veraltet:** stattdessen `get_issue` mit `select: "attachments"` verwenden – wird in 2.0.0 entfernt |
| `delete_file` | Anhang eines Issues dauerhaft löschen (Anhang-ID aus `get_issue`); erfordert MantisBT 2.29 oder neuer; wird von `MANTIS_DISABLE_DESTRUCTIVE=true` ausgeblendet |
| `upload_file` | Datei an ein Issue anhängen – bevorzugt: lokaler `file_path` (der Server liest und kodiert die Datei automatisch); Fallback: Base64-kodiertes `content` + `filename` (nur verwenden, wenn `file_path` nicht verfügbar ist) |

### Beziehungen

| Tool | Beschreibung |
|---|---|
| `add_relationship` | Beziehung zwischen zwei Issues erstellen; optionaler `type_name`-Parameter akzeptiert einen String-Namen (z.B. `"related_to"`, `"duplicate_of"`) als Alternative zur numerischen `type_id`; `response: "short"` liefert nur das Quell-Issue und die neue Beziehung |
| `remove_relationship` | Beziehung von einem Issue entfernen (die `id` aus dem Beziehungsobjekt verwenden, nicht die type-ID) |

### Beobachter

| Tool | Beschreibung |
|---|---|
| `add_monitor` | **Veraltet:** stattdessen `update_issue` mit `add_monitors` verwenden – wird in 2.0.0 entfernt |
| `remove_monitor` | **Veraltet:** stattdessen `update_issue` mit `remove_monitors` verwenden – wird in 2.0.0 entfernt |

### Tags

| Tool | Beschreibung |
|---|---|
| `list_tags` | Alle verfügbaren Tags auflisten; greift auf den Metadaten-Cache zurück, wenn `GET /tags` mit 404 antwortet (vorher `get_metadata` mit `refresh: true` ausführen) |
| `attach_tags` | **Veraltet:** stattdessen `update_issue` mit `add_tags` verwenden – wird in 2.0.0 entfernt |
| `detach_tag` | **Veraltet:** stattdessen `update_issue` mit `remove_tags` verwenden – wird in 2.0.0 entfernt |

### Projekte

| Tool | Beschreibung |
|---|---|
| `list_projects` | Alle zugänglichen Projekte auflisten; gibt normalisierte Projektdaten zurück (konsistent mit dem Metadaten-Cache) |
| `get_project` | Stammdaten eines Projekts (id, name, status, enabled, Unterprojekte) sowie auf Anfrage Kategorien, Benutzer und/oder Versionen in einem Aufruf; `access_level` und `member_query` implizieren `users`; `obsolete`/`inherit` implizieren `versions` |
| `create_project` | Projekt anlegen; nur `name` ist Pflicht, optional `description`, `view_state`, `status`, `enabled` und `inherit_global`; wird nur mit `MANTIS_CREATE_PROJECT=true` angeboten; erfordert `create_project_threshold` (MantisBT-Standard: Administrator) |
| `update_project` | Projekt umbenennen (`name`), Kategorien anlegen (`add_categories`), umbenennen, neu zuweisen oder deaktivieren (`update_categories`) und Custom Fields verknüpfen (`link_fields`); `project_id: 0` adressiert globale Kategorien; erfordert `manage_project_threshold` und, außer zum Umbenennen des Projekts, MantisBT 2.29 oder neuer; `link_fields` braucht zusätzlich `custom_field_link_threshold` |
| `remove_project_items` | Kategorien dauerhaft löschen (`delete_categories`) und Custom Fields vom Projekt lösen (`unlink_fields`); erfordert MantisBT 2.29 oder neuer und `manage_project_threshold`; wird von `MANTIS_DISABLE_DESTRUCTIVE=true` ausgeblendet |
| `get_project_versions` | **Veraltet:** stattdessen `get_project` mit `include: ["versions"]` verwenden – wird in 2.0.0 entfernt |
| `create_version` | Neue Version in einem Projekt erstellen; gibt das erstellte Versionsobjekt zurück (id, name, description, released, obsolete, timestamp); erfordert `manage_project_threshold` (Standard: Manager) |
| `update_version` | Bestehende Version aktualisieren; nur übergebene Felder werden geändert (mindestens eines erforderlich); Umbenennen schreibt version/target_version/fixed_in_version aller referenzierenden Issues neu; optionales `next_version` (nur zusammen mit `released: true`) legt eine Folgeversion im gleichen Aufruf an; erfordert `manage_project_threshold` (Standard: Manager) |
| `release_version` | **Veraltet:** stattdessen `update_version` mit `released: true`, `timestamp` und optional `next_version` verwenden – wird in 2.0.0 entfernt |
| `delete_version` | Version dauerhaft löschen – nicht umkehrbar, MantisBT leert version/target_version/fixed_in_version aller referenzierenden Issues; `update_version` mit `obsolete=true` als nicht-destruktive Alternative bevorzugen; erfordert `manage_project_threshold` (Standard: Manager) |
| `get_project_categories` | **Veraltet:** stattdessen `get_project` mit `include: ["categories"]` verwenden – wird in 2.0.0 entfernt |
| `get_project_users` | **Veraltet:** stattdessen `get_project` mit `include: ["users"]` verwenden – wird in 2.0.0 entfernt |
| `find_project_member` | **Veraltet:** stattdessen `get_project` mit `member_query` verwenden (kein `limit`, liefert alle Treffer) – wird in 2.0.0 entfernt |

### Semantische Suche *(optional)*

Die semantische Suche versteht die *Bedeutung* einer Anfrage, nicht nur ihre Stichwörter. Formuliere in natürlicher Sprache – die Suche findet konzeptuell verwandte Issues, auch wenn die genauen Begriffe nicht übereinstimmen:

+ *»Login funktioniert nach Passwort-Reset nicht«* – findet Issues rund um Authentifizierungsgrenzfälle
+ *»Performance-Probleme auf der Checkout-Seite«* – liefert verwandte Meldungen unabhängig von der verwendeten Terminologie
+ *»doppelte Einträge in der Rechnungsliste«* – erkennt auch Issues, die als ›zweifach angezeigt‹, ›dupliziert‹ o.ä. beschrieben sind

Das Embedding-Modell (~80 MB) läuft vollständig **offline** – kein OpenAI-Key, keine externe API. Es wird beim ersten Start einmalig heruntergeladen und lokal gecacht. Issues werden bei jedem Serverstart inkrementell indexiert (nur neue und geänderte Issues werden neu verarbeitet). Starten mehrere Client-Sitzungen gleichzeitig einen Server, synchronisiert nur einer davon den gemeinsamen Index. Das Modell wird bei der ersten Nutzung geladen und nach 10 Minuten ohne Einbetten wieder entladen, damit ruhende Sitzungen seinen Speicher (~0,9 GB pro Serverprozess) nicht dauerhaft belegen. Lange Beschreibungen werden in bis zu 8 Abschnitte geteilt, damit auch Details weiter unten gefunden werden; der Index enthält dadurch etwa 1,7 Vektoren pro Issue (rund 115 MB bei 7.700 Issues), die jeder Serverprozess mit aktivierter Suche im Speicher hält. Die Rangfolge berücksichtigt zusätzlich exakte Stichworttreffer, sodass eine Suche nach einem Bezeichner, Fehlercode oder einer Versionsnummer die Issues findet, die ihn enthalten – und alle Issues, die eine solche Kennung vollständig enthalten, vor allen anderen auflistet, sofern die Kennung nicht in mehr als 20 Issues vorkommt.

Aktivierung mit `MANTIS_SEARCH_ENABLED=true`. Die Suche braucht außerdem das Paket `@huggingface/transformers`, das seit 1.20.0 nicht mehr mit dem Server installiert wird: Es bringt ONNX Runtime und `sharp` mit und würde jede Installation verlangsamen, auch bei abgeschalteter Suche. Mit `npx` wird es als zweites Paket angegeben:

```json
{
  "mcpServers": {
    "mantisbt": {
      "command": "npx",
      "args": ["-y", "-p", "@dpesch/mantisbt-mcp-server", "-p", "@huggingface/transformers", "mantisbt-mcp-server"],
      "env": {
        "MANTIS_BASE_URL": "https://your-mantis.example.com/api/rest",
        "MANTIS_API_KEY": "your-api-token",
        "MANTIS_SEARCH_ENABLED": "true"
      }
    }
  }
}
```

Bei globaler Installation `npm install -g @dpesch/mantisbt-mcp-server @huggingface/transformers`, in einem lokalen Checkout genügt `npm install` (dort ist es eine Entwicklungsabhängigkeit). Das Docker-Image enthält es bereits. Fehlt das Paket, startet der Server trotzdem; die Such-Tools und der Start-Sync melden dann, wie es nachinstalliert wird.

| Tool | Beschreibung |
|---|---|
| `search_issues` | Natürlichsprachige Suche über alle indizierten Issues – kombiniert semantische Ähnlichkeit mit Stichwortsuche (BM25), damit auch exakte Begriffe wie Bezeichner oder Fehlercodes gefunden werden; Issues, die eine Kennung aus der Anfrage enthalten (Auftragsnummer, CVE, Version, Code-Bezeichner), stehen vorn; liefert Top-N-Ergebnisse mit der Cosine-Similarity als `score`, sortiert nach der kombinierten Rangfolge; optionales `select` (kommagetrennte Feldnamen) reichert jedes Ergebnis mit den angeforderten Issue-Feldern an; optionales `highlight` (boolean, Standard `false`) fügt je Ergebnis ein `highlights`-Feld mit keyword-basierten Ausschnitten aus `summary` und `description` hinzu (Treffer werden in `**fett**` dargestellt) |
| `rebuild_search_index` | Suchindex aufbauen oder aktualisieren; optionales `project_id` beschränkt ihn auf ein Projekt; `full: true` löscht und baut ihn vollständig neu |
| `get_search_index_status` | **Veraltet:** stattdessen `get_metadata` (Feld `search_index`) verwenden – wird in 2.0.0 entfernt |

#### Welches Backend wählen?

| | `vectra` *(Standard)* | `sqlite-vec` |
|---|---|---|
| Abhängigkeiten | Keine (reines JS) | Benötigt native Build-Tools |
| Installation | Enthalten | `npm install sqlite-vec better-sqlite3` |
| Geeignet für | Bis ~10.000 Issues | Ab 10.000 Issues |
| Performance | Für die meisten Instanzen ausreichend | Schneller bei großen Datenmengen |

Mit `vectra` starten. Zu `sqlite-vec` wechseln, wenn Indexierungszeiten oder Abfragen spürbar langsam werden.

```bash
npm install sqlite-vec better-sqlite3
# dann MANTIS_SEARCH_BACKEND=sqlite-vec setzen
```

### Metadaten & System

| Tool | Beschreibung |
|---|---|
| `get_metadata` | Gecachte Metadaten abrufen: `detail: "summary"` (Standard) liefert Projekt-/Tag-Zählwerte und Benutzer-/Versions-/Kategorie-Zählwerte je Projekt; `detail: "full"` liefert den vollständigen rohen Cache; `refresh: true` lädt alle Daten zuerst von MantisBT nach; mit aktivierter semantischer Suche enthält die Antwort zusätzlich einen `search_index`-Block |
| `get_version` | Version dieses MCP-Servers und der verbundenen MantisBT-Installation in einer Antwort; der Server-Teil nennt zusätzlich Commit und Build-Zeitpunkt (Anhang `-dev`, wenn es kein veröffentlichter Release ist); `check_latest` (Standard `true`) vergleicht MantisBT mit dem neuesten GitHub-Release; `mantis` enthält `error`, wenn MantisBT nicht erreichbar ist |
| `get_issue_schema` | Gültige `select`-Felder (`fields`, `fields_source`) und Enum-Werte (`enums`: severity, status, priority, resolution, reproducibility) für diesen MantisBT-Server in einer Antwort; optionale `project_id` schränkt die Feldermittlung ein – vor `create_issue` / `update_issue` oder beim Aufbau eines `select`-Strings verwenden |
| `get_issue_fields` | **Veraltet:** stattdessen `get_issue_schema` verwenden – wird in 2.0.0 entfernt |
| `get_issue_enums` | **Veraltet:** stattdessen `get_issue_schema` verwenden; die Ressource `mantis://enums` bleibt – wird in 2.0.0 entfernt |
| `get_metadata_full` | **Veraltet:** stattdessen `get_metadata` mit `detail: "full"` verwenden – wird in 2.0.0 entfernt |
| `sync_metadata` | **Veraltet:** stattdessen `get_metadata` mit `refresh: true` verwenden – wird in 2.0.0 entfernt |
| `list_filters` | Gespeicherte Filter auflisten |
| `get_current_user` | Eigenes Benutzerprofil abrufen – enthält `language` (die MantisBT-Sprache des Benutzers, ein Hinweis auf die Sprache für Issue-Texte und Notizen) |
| `list_languages` | **Veraltet:** stattdessen `get_current_user` (Feld `language`) verwenden – wird in 2.0.0 entfernt |
| `get_config` | MantisBT-Konfigurationsoptionen per `GET /config` lesen; erforderlich `options` (Array von Optionsnamen, z.B. `status_enum_string`, `status_enum_workflow`) |
| `get_mantis_version` | **Veraltet:** stattdessen `get_version` verwenden – wird in 2.0.0 entfernt |
| `get_mcp_version` | **Veraltet:** stattdessen `get_version` verwenden – wird in 2.0.0 entfernt |

## Token-Verbrauch

Der Server übernimmt das Zählen und die Feldprojektion selbst – das Modell erhält eine kompakte Zusammenfassung, statt rohe Issue-Listen zu lesen. Gemessen am 2026-10-31 an einer MantisBT-2.28-Installation (604 Issues, fünf Issues mit langen Beschreibungen und Notizen):

| Aufgabe | Vorher | Tokens | Nachher | Tokens | Ersparnis |
|---|---|---:|---|---:|---:|
| Statusübersicht eines Projekts (604 Issues) | `list_issues`, alle Seiten | 1.274.398 | `list_issues` + `group_by: "status"` | 165 | 99,9 % |
| Offene Issues je Bearbeiter | `list_issues` Status `"open"` + `select`, alle Seiten ¹ | 2.686 | `list_issues` + `group_by: "handler"` | 108 | 95,9 % |
| 5 Issues mit ausgewählten Feldern | `get_issue` issue_ids, ohne `select` | 16.272 | `get_issue` issue_ids + `select` | 623 | 96,1 % |

¹ `list_issues` durchsucht bei aktiven clientseitigen Filtern höchstens 500 Issues – der »Vorher«-Wert ist daher zu niedrig angesetzt.

Tokens geschätzt als Zeichen / 4. Zur Reproduktion an der eigenen Instanz (erfordert einen Git-Checkout, nicht per npx verfügbar):

```bash
MANTIS_BASE_URL=… MANTIS_API_KEY=… \
  BENCHMARK_PROJECT_ID=12 BENCHMARK_ISSUE_IDS=101,102,103,104,105 \
  npm run benchmark
```

Anmeldedaten können auch aus `.env.local` kommen.

## Verfügbare Ressourcen

MCP-Ressourcen sind URI-adressierbare, schreibgeschützte Daten, die Clients direkt abrufen können, ohne ein Tool aufzurufen. Sie sind das dritte MCP-Primitiv neben Tools und Prompts. Hinweis: Ressourcen werden von MCP-Clients weniger breit unterstützt als Tools – bitte die Dokumentation des jeweiligen Clients prüfen.

| Ressource-URI | Beschreibung |
|---|---|
| `mantis://me` | Profil des authentifizierten API-Benutzers (Live-Abruf) |
| `mantis://projects` | Alle zugänglichen MantisBT-Projekte als kompakte Liste (Cache-basiert, Aktualisierung via `get_metadata` mit `refresh: true`) |
| `mantis://projects/{id}` | Kombinierte Projektansicht: Projektfelder + Benutzer + Versionen + Kategorien in einem Aufruf; Cache-first, List-Support zur Aufzählung aller verfügbaren Projekt-URIs |
| `mantis://enums` | Gültige Werte für alle Issue-Enum-Felder: Severity, Priority, Status, Resolution, Reproducibility (Live-Abruf) |

## Verfügbare Prompts

MCP-Prompt-Templates sind Gesprächseinstiege, die den LLM anweisen, strukturierte Eingaben zu sammeln und dann das passende Tool aufzurufen. Es handelt sich nicht um Tools – sie starten einen geführten Arbeitsablauf.

| Prompt | Pflichtargumente | Optionale Argumente | Beschreibung |
|---|---|---|---|
| `create-bug-report` | `project_id`, `category`, `summary`, `description` | `steps_to_reproduce`, `expected`, `actual`, `environment` | Führt durch einen strukturierten Bug-Report und ruft `create_issue` auf |
| `create-feature-request` | `project_id`, `category`, `summary`, `description` | `use_case` | Führt durch einen Feature-Request und ruft `create_issue` auf |
| `summarize-issue` | `issue_id` | – | Ruft das Issue per `get_issue` ab und liefert eine prägnante Zusammenfassung |
| `project-status` | `project_id` | – | Listet Issues per `list_issues` auf und erstellt einen Status-Report nach Schweregrad |

## HTTP-Modus

Für den Einsatz als eigenständiger Server (z.B. in Remote- oder Team-Setups). Standardmäßig (`MCP_HTTP_AUTH_MODE=token`) ist `MCP_HTTP_TOKEN` **Pflicht** und dient als striktes Zugriffs-Gate:

```bash
# Standard ('token'-Modus): MCP_HTTP_TOKEN ist Pflicht; Clients können zusätzlich X-Mantis-Api-Key senden
MCP_HTTP_TOKEN=secret MANTIS_BASE_URL=... MANTIS_API_KEY=... \
  TRANSPORT=http PORT=3456 node dist/index.js

# Opt-in-Mehrbenutzermodus ('mantis-key'): Clients authentifizieren sich direkt per Authorization: Bearer <mantis_key> oder X-Mantis-Api-Key (MANTIS_API_KEY wird für Anfragen nicht verwendet)
MCP_HTTP_AUTH_MODE=mantis-key MANTIS_BASE_URL=... \
  TRANSPORT=http PORT=3456 MCP_HTTP_HOST=0.0.0.0 node dist/index.js
```

Jede `/mcp`-Anfrage muss authentifiziert sein – nicht authentifizierte Anfragen erhalten `401 Unauthorized`. Ein mitgeschickter, aber leerer `X-Mantis-Api-Key` wird mit `401` abgewiesen, statt auf `MANTIS_API_KEY` oder den Bearer-Key auszuweichen. Im `mantis-key`-Modus prüft der Server jeden Key einmal per `GET users/me` und weist ihn mit `401` ab, wenn MantisBT ihn nicht als API-Token angenommen hat: Bei aktiviertem anonymem Login würde MantisBT einen unbekannten Key sonst als anonymes Konto bedienen. Die Prüfung setzt MantisBT 2.3 oder neuer voraus, das die Login-Methode als `X-Mantis-LoginMethod` mitschickt. Das Ergebnis wird fünf Minuten zwischengespeichert; ist MantisBT nicht erreichbar oder antwortet mit einem Serverfehler, bekommt die Anfrage `502`. Ist der Port aus dem Netz erreichbar, gehört ein Reverse-Proxy mit TLS davor – im `mantis-key`-Modus trägt jede Anfrage einen persönlichen API-Key. Hinter dem Gate (bzw. im `mantis-key`-Modus) werden Metadaten-Caches je API-Key isoliert – in `users/` unterhalb von `MANTIS_CACHE_DIR`, wo Verzeichnisse nach sieben Tagen ohne Nutzung entfernt werden (höchstens 1.000 bleiben) – und die semantische Suche (`MANTIS_SEARCH_ENABLED`) ist im Mehrbenutzermodus (`MCP_HTTP_AUTH_MODE=mantis-key`, fehlender `MANTIS_API_KEY` oder `X-Mantis-Api-Key`-Override) deaktiviert, da der Suchindex je Server-Instanz geteilt wird. Im HTTP-Modus ist der `file_path` von `upload_file` deaktiviert, sofern `MANTIS_UPLOAD_DIR` nicht gesetzt ist, und für Anfragen mit eigenem Key immer, da sich alle Aufrufer das Upload-Verzeichnis teilen – stattdessen den Parameter `content` (Base64) verwenden. Ein Request-Body darf standardmäßig höchstens 64 MB groß sein (`MCP_HTTP_MAX_BODY_SIZE`) – größere bekommen `413 Payload Too Large` –, über `content` passen also Dateien bis etwa 48 MB.

Healthcheck: `GET http://localhost:3456/health` (immer öffentlich, kein Token erforderlich)

### Docker

Unter `docker/` stehen ein Multi-Stage-`Dockerfile` sowie eine `docker-compose.yml` bereit:

```bash
cp docker/.env.example docker/.env
# docker/.env anpassen und MANTIS_BASE_URL, MANTIS_API_KEY sowie MCP_HTTP_TOKEN setzen
docker compose -f docker/docker-compose.yml up -d --build
```

`HOST_IP` in `docker/.env` (Standard `127.0.0.1`) steuert, von wo der veröffentlichte Port erreichbar ist – für den Zugriff aus dem Netz eine LAN-IP oder `0.0.0.0` setzen. Für den `mantis-key`-Modus `MCP_HTTP_AUTH_MODE=mantis-key` setzen und `MCP_HTTP_TOKEN` entfernen (siehe `docker/.env.example`).

## Sicherheitshinweise

Ticketbeschreibungen, Notizen und Anhänge schreibt, wer in deinem MantisBT melden oder kommentieren darf – und das Modell liest sie. Behandle sie als **nicht vertrauenswürdige Eingaben**: Eine in einem Ticket versteckte Prompt Injection kann versuchen, das Modell zu schreibenden Tools wie `create_issue`, `update_issue` oder `upload_file` zu bewegen.

+ **`MANTIS_UPLOAD_DIR` setzen – auch im stdio-Modus.** Ohne die Variable liest `upload_file` per `file_path` jede lokale Datei, die der Server-Prozess lesen darf. Eine eingeschleuste Anweisung könnte das Modell dazu bringen, etwa einen privaten SSH-Schlüssel an ein Ticket anzuhängen – sichtbar für alle, die das Ticket lesen können. Mit `MANTIS_UPLOAD_DIR` ist `file_path` auf dieses Verzeichnis beschränkt. Über HTTP ist `file_path` ohne die Variable bereits deaktiviert; ab 2.0.0 gilt das auch für stdio.
+ **Nur die nötigen Tools anbieten.** `MANTIS_TOOLSETS` beschränkt die angebotenen Gruppen – `files` weglassen, wenn nie hochgeladen wird, oder für eine überwiegend lesende Triage nur `issues,meta` verwenden. `MANTIS_DISABLE_DESTRUCTIVE=true` blendet alle Lösch- und Entfern-Tools aus. Beides lohnt sich besonders dort, wo auch Personen außerhalb des eigenen Teams Tickets schreiben. Siehe [Angebotene Tools einschränken](#angebotene-tools-einschränken).
+ **Schreibende Aufrufe vom Client bestätigen lassen.** Alle Tools tragen MCP-Annotationen (`readOnlyHint`, `destructiveHint`), sodass Clients, die sie unterstützen, vor ändernden Aufrufen nachfragen können.

## Dokumentation

+ [**Cookbook**](docs/cookbook.de.md) – Tool-orientierte Rezepte mit direkt verwendbaren Parameter-Beispielen für alle registrierten Tools
+ [**Anwendungsbeispiele**](docs/examples.de.md) – Beispiele in natürlicher Sprache für alltägliche Anwendungsfälle (keine Tool-Namen erforderlich)

## Entwicklung

```bash
npm run init         # Ersteinrichtung: Abhängigkeiten, Git-Hooks, Typprüfung
npm run build        # TypeScript → dist/ kompilieren
npm run typecheck    # Typprüfung ohne Ausgabe
npm run dev          # Watch-Modus für Entwicklung
npm test             # Tests ausführen (vitest)
npm run test:watch   # Tests im Watch-Modus
npm run test:coverage # Coverage-Report
npm run benchmark    # Token-Benchmark gegen eine Live-MantisBT-Instanz (siehe Token-Verbrauch oben)
npm run benchmark:search # Such-Trefferquote und Exakt-Treffer-Reihenfolge auf einem bestehenden Index (gefunden wie vom Server: MANTIS_SEARCH_DIR, MANTIS_BASE_URL, MANTIS_API_KEY), Vektor vs. hybrid
```

`benchmark:search` liest optional handgeschriebene Umschreibungen (`BENCHMARK_PARAPHRASES`) und feste Fälle mit erwarteter Rangfolge (`BENCHMARK_EXACT`); die Dateiformate stehen am Anfang von `scripts/benchmark-search.ts`.

## Lizenz

MIT – siehe [LICENSE](LICENSE)

## Feedback & Mitwirken

Ich freue mich über jede Rückmeldung – Fehlermeldungen, Ideen, Fragen und Pull Requests sind auf beiden Plattformen willkommen:

+ **Codeberg:** [Issues](https://codeberg.org/dpesch/mantisbt-mcp-server/issues) · [Pull Requests](https://codeberg.org/dpesch/mantisbt-mcp-server/pulls)
+ **GitHub:** [Issues](https://github.com/dpesch/mantisbt-mcp-server/issues) · [Pull Requests](https://github.com/dpesch/mantisbt-mcp-server/pulls)

Deutsch ist ausdrücklich willkommen. Vor einem Pull Request bitte [CONTRIBUTING.md](CONTRIBUTING.md) lesen.

Wenn dir der Server nützt, ist ein ⭐ auf [Codeberg](https://codeberg.org/dpesch/mantisbt-mcp-server) oder [GitHub](https://github.com/dpesch/mantisbt-mcp-server) ein schönes Dankeschön – und hilft anderen, das Projekt zu finden.

## Verzeichnisse

Der Server ist in diesen MCP-Verzeichnissen gelistet:

[![MCP Badge](https://lobehub.com/badge/mcp/dpesch-mantisbt-mcp-server)](https://lobehub.com/mcp/dpesch-mantisbt-mcp-server)
[![Mantisbt MCP on mcprush](https://mcprush.com/badge/mantisbt-mcp/score.svg)](https://mcprush.com/to/mantisbt-mcp?ref=badge)
[![Listed on MCP Market](https://mcpmarket.com/badge/server/mantisbt-1.svg?style=compact)](https://mcpmarket.com/server/mantisbt-1?utm_source=readme&utm_medium=badge)

[![MantisBT MCP Server](https://glama.ai/mcp/servers/dpesch/mantisbt-mcp-server/badges/card.svg)](https://glama.ai/mcp/servers/dpesch/mantisbt-mcp-server)
