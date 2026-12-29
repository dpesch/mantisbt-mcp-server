# Cookbook

Tool-orientierte Rezepte für den MantisBT MCP Server – jedes Rezept zeigt genau, welches Tool mit welchen Parametern aufgerufen wird. Beispiele mit natürlicher Sprache sind in [examples.de.md](examples.de.md) zu finden.

---

+ [Verbindung einrichten](#verbindung-einrichten)
  + [Installation ohne URL-Rewriting anbinden](#installation-ohne-url-rewriting-anbinden)
  + [Nur bestimmte Tool-Gruppen anbieten](#nur-bestimmte-tool-gruppen-anbieten)
+ [Die eigene Instanz erkunden](#die-eigene-instanz-erkunden)
  + [Alle Projekte abrufen](#alle-projekte-abrufen)
  + [Gültige select-Felder und Enum-Werte ermitteln](#gültige-select-felder-und-enum-werte-ermitteln)
  + [Konfigurationsoptionen lesen](#konfigurationsoptionen-lesen)
+ [Issues](#issues)
  + [Einzelnes Issue abrufen](#einzelnes-issue-abrufen)
  + [Mehrere Issues in einem Aufruf abrufen](#mehrere-issues-in-einem-aufruf-abrufen)
  + [Issues auflisten (paginiert)](#issues-auflisten-paginiert)
  + [Antwortgröße mit `select` reduzieren](#antwortgröße-mit-select-reduzieren)
  + [Nach Status filtern](#nach-status-filtern)
  + [Nach Bearbeiter oder Melder filtern](#nach-bearbeiter-oder-melder-filtern)
  + [Gespeicherten Filter anwenden](#gespeicherten-filter-anwenden)
  + [Issues je Status, Bearbeiter, Priorität oder Kategorie zählen](#issues-je-status-bearbeiter-priorität-oder-kategorie-zählen)
  + [Issue erstellen](#issue-erstellen)
  + [Statuswechsel wie in der Weboberfläche](#statuswechsel-wie-in-der-weboberfläche)
  + [Issue schließen (Status + Auflösung)](#issue-schließen-status--auflösung)
  + [Issue auflösen mit Begründungs-Notiz (ein Aufruf)](#issue-auflösen-mit-begründungs-notiz-ein-aufruf)
  + [Kurze Antwort statt des ganzen Issues](#kurze-antwort-statt-des-ganzen-issues)
  + [Benutzerdefinierte Felder setzen](#benutzerdefinierte-felder-setzen)
  + [Issue neu zuweisen](#issue-neu-zuweisen)
  + [Fix-Version setzen](#fix-version-setzen)
  + [Issue in ein anderes Projekt verschieben](#issue-in-ein-anderes-projekt-verschieben)
+ [Notizen](#notizen)
  + [Notizen eines Issues abrufen](#notizen-eines-issues-abrufen)
  + [Öffentliche Notiz hinzufügen](#öffentliche-notiz-hinzufügen)
  + [Private Notiz hinzufügen](#private-notiz-hinzufügen)
  + [Notiz löschen](#notiz-löschen)
  + [Notiz ändern](#notiz-ändern)
+ [Dateianhänge](#dateianhänge)
  + [Lokale Datei hochladen](#lokale-datei-hochladen)
  + [Dateiinhalt hochladen (Base64)](#dateiinhalt-hochladen-base64)
  + [Anhänge auflisten](#anhänge-auflisten)
  + [Anhang lesen](#anhang-lesen)
  + [Anhang löschen](#anhang-löschen)
+ [Verknüpfungen](#verknüpfungen)
  + [Als Duplikat markieren](#als-duplikat-markieren)
  + [Als verwandt verknüpfen](#als-verwandt-verknüpfen)
  + [Blockier-Verknüpfung setzen](#blockier-verknüpfung-setzen)
  + [Verknüpfung entfernen](#verknüpfung-entfernen)
+ [Tags](#tags)
  + [Tags per Name anhängen](#tags-per-name-anhängen)
  + [Tag entfernen](#tag-entfernen)
+ [Monitore (Beobachter)](#monitore-beobachter)
  + [Beobachter via update_issue ändern](#beobachter-via-update_issue-ändern)
  + [Beobachter hinzufügen (veraltet)](#beobachter-hinzufügen-veraltet)
  + [Beobachter entfernen (veraltet)](#beobachter-entfernen-veraltet)
+ [Semantische Suche](#semantische-suche)
  + [Initialen Index aufbauen](#initialen-index-aufbauen)
  + [Inkrementelles Index-Update](#inkrementelles-index-update)
  + [Index-Status prüfen](#index-status-prüfen)
  + [Nach Bedeutung suchen](#nach-bedeutung-suchen)
  + [Nach einer Kennung suchen](#nach-einer-kennung-suchen)
  + [Suche mit Felderweiterung](#suche-mit-felderweiterung)
  + [Suche mit Keyword-Highlights](#suche-mit-keyword-highlights)
+ [Projekte & Kategorien](#projekte--kategorien)
  + [Projekt mit Kategorien, Nutzern und Versionen abrufen](#projekt-mit-kategorien-nutzern-und-versionen-abrufen)
  + [Projektkategorien auflisten](#projektkategorien-auflisten)
  + [Projektmitglied suchen](#projektmitglied-suchen)
  + [Projektversion erstellen](#projektversion-erstellen)
  + [Projektversion aktualisieren](#projektversion-aktualisieren)
  + [Version freigeben und nächsten Bugfix-Platzhalter erstellen (veraltet)](#version-freigeben-und-nächsten-bugfix-platzhalter-erstellen-veraltet)
  + [Projektversion löschen](#projektversion-löschen)
  + [Projektkategorien anlegen und ändern](#projektkategorien-anlegen-und-ändern)
  + [Kategorien löschen und Custom Fields lösen](#kategorien-löschen-und-custom-fields-lösen)
+ [Metadaten](#metadaten)
  + [Metadaten-Zusammenfassung abrufen](#metadaten-zusammenfassung-abrufen)
  + [Metadaten-Cache aktualisieren](#metadaten-cache-aktualisieren)
  + [Vollständigen Metadaten-Cache abrufen](#vollständigen-metadaten-cache-abrufen)
+ [Version & Diagnose](#version--diagnose)
  + [Versionen abrufen (MCP-Server und MantisBT)](#versionen-abrufen-mcp-server-und-mantisbt)
  + [Aktuellen Benutzer abrufen](#aktuellen-benutzer-abrufen)
+ [Ressourcen](#ressourcen)
  + [Eigenes Benutzerprofil lesen](#eigenes-benutzerprofil-lesen)
  + [Alle Projekte lesen](#alle-projekte-lesen)
  + [Einzelnes Projekt mit allen Details lesen](#einzelnes-projekt-mit-allen-details-lesen)
  + [Issue-Enum-Werte lesen](#issue-enum-werte-lesen)
+ [Prompts](#prompts)
  + [Bug-Report erstellen](#bug-report-erstellen)
  + [Feature-Request erstellen](#feature-request-erstellen)
  + [Issue zusammenfassen](#issue-zusammenfassen)
  + [Projekt-Status-Report](#projekt-status-report)
+ [Destruktive Operationen](#destruktive-operationen)
  + [Issue löschen](#issue-löschen)

---

## Verbindung einrichten

### Installation ohne URL-Rewriting anbinden

Manche MantisBT-Installationen liefern die REST-API ausschließlich über ihren Front-Controller aus – typischerweise Apache ohne `mod_rewrite` oder IIS ohne Rewrite-Modul. Dort liefert `/api/rest/issues` einen 404, während `/api/rest/index.php/issues` funktioniert.

**Variante A – Flag explizit setzen:**

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com",
    "MANTIS_API_KEY": "dein-api-token",
    "MANTIS_USE_INDEX_PHP": "true"
  }
}
```

**Variante B – vollständige REST-URL eintragen und erkennen lassen:**

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com/api/rest/index.php",
    "MANTIS_API_KEY": "dein-api-token"
  }
}
```

Endet `MANTIS_BASE_URL` auf `/api/rest/index.php`, wird das index.php-Routing automatisch aktiviert. Ein explizit gesetztes `MANTIS_USE_INDEX_PHP` hat immer Vorrang vor der Erkennung – steht es zusammen mit einer solchen URL auf `false`, wird das normale `/api/rest/`-Routing erzwungen und eine Warnung auf stderr ausgegeben.

**Prüfen:** `get_version` aufrufen. Kommt eine Antwort zurück, stimmt das Routing.

---

### Nur bestimmte Tool-Gruppen anbieten

Standardmäßig sind 44 Tools aktiv (Suche und `create_project` deaktiviert). Mit `MANTIS_TOOLSETS` lassen sich nur die benötigten Gruppen laden – das hält den Kontext des Modells kürzer. Mit `MANTIS_DISABLE_DESTRUCTIVE=true` werden alle destruktiven Tools ausgeblendet, unabhängig von den aktiven Gruppen; `update_issue` lehnt dann auch `remove_monitors` ab.

Gültige Gruppennamen: `issues`, `notes`, `links`, `files`, `projects`, `versions`, `meta`, `search`. Ein unbekannter Name stoppt den Server beim Start mit einer Meldung, die die gültigen Namen auflistet. Veraltete Tools gehören zur gleichen Gruppe wie ihr Ersatz, außer `attach_tags` und `detach_tag`: Sie bleiben in `links`. Die vollständige Zuordnung von Gruppe zu Tools findet sich unter [Angebotene Tools einschränken im README](../README.de.md#angebotene-tools-einschränken).

**Beispiel A – Triage-Setup** (`issues`, `notes`, `meta`; keine destruktiven Operationen):

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com",
    "MANTIS_API_KEY": "dein-api-token",
    "MANTIS_TOOLSETS": "issues,notes,meta",
    "MANTIS_DISABLE_DESTRUCTIVE": "true"
  }
}
```

**Beispiel B – alle Gruppen, nur Löschschutz** (37 von 44 Standard-Tools):

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com",
    "MANTIS_API_KEY": "dein-api-token",
    "MANTIS_DISABLE_DESTRUCTIVE": "true"
  }
}
```

Die Gruppe `search` erfordert zusätzlich `MANTIS_SEARCH_ENABLED=true`. Fehlt `search` in `MANTIS_TOOLSETS`, wird das Such-Modul – Index, Embedding-Modell, Hintergrund-Sync – gar nicht gestartet, auch wenn `MANTIS_SEARCH_ENABLED=true` gesetzt ist.

> **HTTP-Server:** für einen eigenständigen Server mit `TRANSPORT=http` – Authentifizierung per Token oder per eigenem MantisBT-Schlüssel, Metadaten-Caches je Benutzer, Upload-Beschränkungen – siehe [HTTP-Modus im README](../README.de.md#http-modus). Mit dem eigenen Schlüssel eines Aufrufers ist die semantische Suche nicht verfügbar.

---

## Die eigene Instanz erkunden

### Alle Projekte abrufen

Gibt die vollständige Liste der mit dem API-Key zugänglichen Projekte zurück.

**Tool:** `list_projects`

**Parameter:** _(keine)_

**Request:**

```json
{}
```

**Response:**

```json
[
  { "id": 3, "name": "Webshop", "status": { "id": 10, "name": "development" }, "enabled": true },
  { "id": 5, "name": "Backend API", "status": { "id": 10, "name": "development" }, "enabled": true }
]
```

---

### Gültige select-Felder und Enum-Werte ermitteln

Gibt die gültigen `select`-Feldnamen und die Enum-Werte (severity, status, priority, resolution, reproducibility) für diesen MantisBT-Server in einem Aufruf zurück. Vor dem Aufbau eines `select`-Strings oder dem Setzen von Enum-Feldern in `create_issue` / `update_issue` aufrufen.

**Tool:** `get_issue_schema`

**Parameter:**
+ `project_id` – _(optional)_ Feldermittlung auf ein bestimmtes Projekt einschränken

**Request:**

```json
{}
```

**Response:**

```json
{
  "fields": [
    "additional_information", "attachments", "category", "created_at",
    "description", "fixed_in_version", "handler", "id", "notes",
    "priority", "project", "relationships", "reporter", "resolution",
    "severity", "status", "summary", "tags", "target_version",
    "updated_at", "version", "view_state"
  ],
  "fields_source": "live",
  "enums": {
    "severity": [
      { "id": 10, "name": "feature" },
      { "id": 20, "name": "trivial" },
      { "id": 50, "name": "major" },
      { "id": 60, "name": "crash" }
    ],
    "status": [
      { "id": 10, "name": "new" },
      { "id": 50, "name": "assigned" },
      { "id": 80, "name": "resolved" },
      { "id": 90, "name": "closed" }
    ],
    "priority": [
      { "id": 10, "name": "none" },
      { "id": 20, "name": "low" },
      { "id": 30, "name": "normal" },
      { "id": 40, "name": "high" },
      { "id": 50, "name": "urgent" },
      { "id": 60, "name": "immediate" }
    ],
    "resolution": [
      { "id": 10, "name": "open" },
      { "id": 20, "name": "fixed" },
      { "id": 60, "name": "duplicate" }
    ],
    "reproducibility": [
      { "id": 10, "name": "always" },
      { "id": 30, "name": "sometimes" },
      { "id": 70, "name": "have not tried" }
    ]
  }
}
```

`fields_source` ist `"cache"`, `"live"` oder `"static"`. Auf lokalisierten Installationen kann jeder Enum-Eintrag ein `label` (lokalisiert) und einen `canonical_name` (englischer Standardname) enthalten. `create_issue` akzeptiert beides – kanonische englische Namen (z.B. `minor`) wie auch lokalisierte Namen; der Server löst den Wert automatisch auf.

> **Veraltet:** `get_issue_fields` (nur Felder) und `get_issue_enums` (nur Enums) werden durch `get_issue_schema` abgelöst – sie werden in 2.0.0 entfernt. Die Ressource `mantis://enums` bleibt erhalten.

---

### Konfigurationsoptionen lesen

Gibt den Rohwert einer oder mehrerer MantisBT-Konfigurationsoptionen zurück, zum Beispiel den Status-Workflow – welcher Status auf welchen folgen darf. Der Server reicht die Antwort von MantisBT unverändert durch.

**Tool:** `get_config`

**Parameter:**
+ `options` – Array mit Namen von Konfigurationsoptionen, z. B. `"status_enum_workflow"`, `"status_enum_string"`, `"view_state_enum_string"`, `"access_levels_enum_string"`

**Request:**

```json
{
  "options": ["status_enum_workflow"]
}
```

**Response (Ausschnitt):**

```json
{
  "configs": [
    {
      "option": "status_enum_workflow",
      "value": {
        "10": "20:feedback,30:acknowledged,40:confirmed,50:assigned,80:resolved",
        "50": "10:new,20:feedback,80:resolved"
        // ...
      }
    }
  ]
}
```

Jeder Schlüssel von `value` ist eine aktuelle Status-ID, die Zeichenkette listet die von dort erreichbaren Status als `id:name`-Paare.

---

## Issues

### Einzelnes Issue abrufen

Ruft ein einzelnes Issue anhand seiner numerischen ID ab, inklusive Notizen, Anhängen, Tags und Verknüpfungen.

**Tool:** `get_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `select` – _(optional)_ kommagetrennte Feldliste (server-seitige Projektion); reduziert die Antwortgröße bei großen Issues deutlich, z.B. `"id,summary,status,notes"`

> **Veraltet:** `id` ist der frühere Name von `issue_id` – er funktioniert weiter, wird aber in 2.0.0 entfernt. Werden beide mit unterschiedlichen Werten angegeben, schlägt der Aufruf fehl.

**Request:**

```json
{
  "issue_id": 1042
}
```

Kompakte Variante (nur die benötigten Felder):

```json
{
  "issue_id": 1042,
  "select": "id,summary,status,handler"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "description": "Tapping the login button on iPhone 14 / Safari 17 does nothing.",
  "project": { "id": 3, "name": "Webshop" },
  "category": { "id": 1, "name": "UI" },
  "status": { "id": 50, "name": "assigned" },
  "resolution": { "id": 10, "name": "open" },
  "priority": { "id": 30, "name": "normal" },
  "severity": { "id": 50, "name": "major" },
  "reporter": { "id": 4, "name": "jsmith" },
  "handler": { "id": 7, "name": "jdoe" },
  "created_at": "2024-11-03T09:14:22+00:00",
  "updated_at": "2024-11-05T14:02:11+00:00",
  "tags": [],
  "notes": [],
  "attachments": [],
  "relationships": [],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

---

### Mehrere Issues in einem Aufruf abrufen

Ruft bis zu 50 Issues in einem einzigen MCP-Aufruf ab. Die Anfragen laufen parallel (max. 5 gleichzeitig). Nicht zugängliche IDs liefern `null` an ihrer Position – der Aufruf schlägt nie wegen einzelner fehlender IDs fehl.

**Tool:** `get_issue`

**Parameter:**
+ `issue_ids` – Array numerischer Issue-IDs (1–50)
+ `select` – _(optional)_ kommagetrennte Feldliste

> **Veraltet:** `ids` ist der frühere Name von `issue_ids` – er funktioniert weiter, wird aber in 2.0.0 entfernt.

**Request:**

```json
{
  "issue_ids": [1042, 1041, 9999]
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login-Button auf mobilem Safari reagiert nicht",
      "status": { "id": 50, "name": "assigned" },
      "view_url": "https://mantis.example.com/view.php?id=1042"
    },
    {
      "id": 1041,
      "summary": "Checkout-Gesamtbetrag wird falsch gerundet",
      "status": { "id": 40, "name": "confirmed" },
      "view_url": "https://mantis.example.com/view.php?id=1041"
    },
    null
  ],
  "requested": 3,
  "found": 2,
  "failed": 1
}
```

> **Hinweis:** `null`-Einträge zeigen IDs an, die nicht gefunden oder nicht zugänglich waren. `failed` gibt an, wie viele IDs nicht abgerufen werden konnten.

> **Veraltet:** `get_issues` bietet dieselbe Funktion, ist aber veraltet – stattdessen `get_issue` mit `issue_ids` wie oben gezeigt verwenden; `get_issues` wird in 2.0.0 entfernt.

---

### Issues auflisten (paginiert)

Gibt eine paginierte Liste von Issues zurück, optional auf ein Projekt beschränkt.

**Tool:** `list_issues`

**Parameter:**
+ `project_id` – _(optional)_ numerische Projekt-ID
+ `page` – _(optional)_ Seitennummer, Standard 1
+ `page_size` – _(optional)_ Issues pro Seite, Standard 50

**Request:**

```json
{
  "project_id": 3,
  "page": 1,
  "page_size": 25
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" },
      "view_url": "https://mantis.example.com/view.php?id=1042"
    },
    {
      "id": 1041,
      "summary": "Checkout total rounds incorrectly",
      "status": { "id": 40, "name": "confirmed" },
      "handler": { "id": 4, "name": "jsmith" },
      "view_url": "https://mantis.example.com/view.php?id=1041"
    }
    // ...
  ]
}
```

---

### Antwortgröße mit `select` reduzieren

Eine kommagetrennte Liste von Feldnamen übergeben, um nur die benötigten Felder zu erhalten. Reduziert die Payload-Größe bei großen Listen erheblich.

**Tool:** `list_issues`

**Parameter:**
+ `project_id` – _(optional)_ numerische Projekt-ID
+ `select` – kommagetrennte Feldnamen

**Request:**

```json
{
  "project_id": 3,
  "select": "id,summary,status,handler"
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" },
      "view_url": "https://mantis.example.com/view.php?id=1042"
    }
    // ...
  ]
}
```

> **Hinweis:** Mit `get_issue_schema()` lassen sich alle verfügbaren Feldnamen anzeigen.

> **Hinweis:** `view_url` ist in allen Issue-Responses immer vorhanden – es wird vom MCP-Server injiziert und wird durch den `select`-Parameter nicht beeinflusst.

---

### Nach Status filtern

Gibt nur Issues mit einem bestimmten Status zurück. Der Filter wird clientseitig angewendet – das Tool durchsucht intern bis zu 500 Issues. Beendet dieses Limit die Suche, bevor die Seite voll ist, enthält die Antwort `"truncated": true`.

**Tool:** `list_issues`

**Parameter:**
+ `project_id` – _(optional)_ numerische Projekt-ID
+ `status` – Status-Name als Zeichenkette (z. B. `"new"`, `"assigned"`, `"resolved"`)

**Request:**

```json
{
  "project_id": 3,
  "status": "assigned"
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" }
    }
    // ...
  ]
}
```

> **Hinweis:** Kanonische Statusnamen (z.B. `"new"`, `"resolved"`) werden zur numerischen ID aufgelöst und per `issue.status.id` gefiltert – funktioniert auch auf lokalisierten Installationen, bei denen die API übersetzte Statusnamen zurückgibt. Direkt übergebene lokalisierte Namen (z.B. `"Neu"`) werden als Fallback über den Namen abgeglichen. Das Kürzel `"open"` (alle Status mit id < 80) steht unabhängig von der Installationssprache immer zur Verfügung.

> **Hinweis:** Bei großen Projekten mit vielen Issues stattdessen einen vorgespeicherten MantisBT-Filter über `filter_id` verwenden – die clientseitige Filterung durchsucht nur die ersten 500 Issues (10 Seiten × 50). Mit `sort` werden alle passenden Issues durchsucht, siehe [Issues sortieren](#issues-sortieren).

---

### Nach Bearbeiter oder Melder filtern

Gibt Issues gefiltert nach dem zugewiesenen Benutzer oder dem Melder zurück. Beide Filter werden clientseitig angewendet.

**Tool:** `list_issues`

**Parameter:**
+ `project_id` – _(optional)_ numerische Projekt-ID
+ `assigned_to` – _(optional)_ numerische Benutzer-ID des Bearbeiters
+ `reporter_id` – _(optional)_ numerische Benutzer-ID des Melders

**Request:**

```json
{
  "project_id": 3,
  "assigned_to": 7
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" }
    }
    // ...
  ]
}
```

---

### Gespeicherten Filter anwenden

Einen in MantisBT vorgespeicherten Filter anhand seiner ID verwenden. Dies ist die empfohlene Vorgehensweise bei großen Datenmengen.

**Schritt 1 – Verfügbare Filter auflisten:**

**Tool:** `list_filters`

**Request:**

```json
{}
```

**Response:**

```json
[
  { "id": 12, "name": "My open issues", "owner": { "id": 4, "name": "jsmith" } },
  { "id": 15, "name": "Critical bugs", "owner": { "id": 4, "name": "jsmith" } }
]
```

**Schritt 2 – Issues mit der Filter-ID abrufen:**

**Tool:** `list_issues`

**Parameter:**
+ `filter_id` – numerische Filter-ID aus Schritt 1

**Request:**

```json
{
  "filter_id": 12
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" }
    }
    // ...
  ]
}
```

---

### Issues sortieren

Gibt die passenden Issues in der gewünschten Reihenfolge zurück, z. B. die offenen Issues, die am längsten nicht mehr geändert wurden. Der MCP-Server sortiert selbst, weil die MantisBT-REST-API keine Sortierung unterstützt.

**Tool:** `list_issues`

**Parameter:**
+ `sort` – _(optional)_ `"id"`, `"updated_at"` (Alias `"last_updated"`), `"created_at"`, `"priority"`, `"severity"`, `"status"`, `"resolution"`, `"summary"`, `"category"`, `"handler"` oder `"reporter"`; andere Werte werden abgelehnt
+ `direction` – _(optional)_ `"ASC"` oder `"DESC"` (Standard); ohne `sort` gilt die Richtung für `"updated_at"`
+ alle Filter, `page`, `page_size` und `select` wie gewohnt

**Request:**

```json
{
  "project_id": 3,
  "status": "open",
  "sort": "updated_at",
  "direction": "ASC",
  "page_size": 2,
  "select": "id,summary,updated_at"
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 212,
      "summary": "Export drops the last CSV column",
      "updated_at": "2024-03-11T09:14:52+01:00",
      "view_url": "https://mantis.example.com/view.php?id=212"
    },
    {
      "id": 347,
      "summary": "Tooltip hidden behind the dialog",
      "updated_at": "2024-06-02T16:40:07+02:00",
      "view_url": "https://mantis.example.com/view.php?id=347"
    }
  ]
}
```

> **Hinweis:** Priorität, Schweregrad, Status und Lösung werden nach ihrer numerischen ID sortiert, nicht nach dem Namen. Issues ohne Wert (z. B. ohne Bearbeiter) stehen in beiden Richtungen am Ende; bei gleichen Werten entscheidet die Issue-ID.

> **Hinweis:** Ohne `sort` und `direction` steht das zuletzt geänderte Issue vorn. Ein gespeicherter Filter (`filter_id`) behält seine eigene Reihenfolge, solange keiner der beiden Parameter gesetzt ist.

> **Hinweis:** Vor dem Sortieren werden alle passenden Issues geladen, höchstens 50.000 (etwa 1 s für 8.300 Issues); wird das Limit erreicht, enthält die Antwort `"truncated": true`. Ein `select` ohne lange Felder wie `description` oder `notes` spart eine Anfrage je zurückgegebenem Issue.

---

### Issues je Status, Bearbeiter, Priorität oder Kategorie zählen

Gibt die Anzahl der passenden Issues gruppiert nach einem einzelnen Feld zurück, anstatt einzelne Issues aufzulisten – deutlich weniger Tokens als das Lesen aller Seiten.

**Tool:** `list_issues`

**Parameter:**
+ `project_id` – _(optional)_ numerische Projekt-ID
+ `group_by` – `"status"`, `"handler"`, `"priority"` oder `"category"`
+ `status`, `assigned_to`, `reporter_id`, Datumsfilter – _(optional)_ alle Filter greifen weiterhin; `page`, `page_size`, `select`, `sort` und `direction` werden ignoriert

**Request:**

```json
{
  "project_id": 3,
  "group_by": "status"
}
```

**Response:**

```json
{
  "group_by": "status",
  "total": 604,
  "groups": [
    { "id": 80, "name": "resolved", "label": "erledigt", "count": 412 },
    { "id": 50, "name": "assigned", "label": "zugewiesen", "count": 98 },
    { "id": 40, "name": "confirmed", "label": "bestätigt", "count": 57 },
    { "id": 20, "name": "feedback", "label": "Rückmeldung", "count": 37 }
  ]
}
```

Die Gruppen sind absteigend nach Anzahl, danach aufsteigend nach Name sortiert. Das Feld `label` enthält den lokalisierten Anzeigenamen und entfällt bei Gruppen ohne Label (z.B. Bearbeiter).

**Request (Bearbeiter, nur offene Issues):**

```json
{
  "project_id": 3,
  "group_by": "handler",
  "status": "open"
}
```

**Response:**

```json
{
  "group_by": "handler",
  "total": 185,
  "groups": [
    { "id": 7, "name": "jdoe", "count": 72 },
    { "id": 4, "name": "jsmith", "count": 68 },
    { "id": null, "name": "(unassigned)", "count": 45 }
  ]
}
```

> **Hinweis:** Der Server durchsucht alle passenden Issues bis zu einem Limit von 50.000. Wird das Limit erreicht, enthält die Antwort `"truncated": true` und die Zählwerte sind unvollständig. Das ist ein deutlich größerer Scan als das 500-Issue-Limit der clientseitigen Filter in `list_issues`.

---

### Issue erstellen

Legt ein neues Issue in MantisBT an.

**Tool:** `create_issue`

**Parameter:**
+ `summary` – Titel des Issues; einzeilig und höchstens 128 Zeichen lang (MantisBT 2.29 lehnt Zeilenumbrüche und längere Titel ab, der Server prüft das deshalb vor der Anfrage – Details gehören in `description`)
+ `project_id` – numerische Projekt-ID
+ `category` – Kategoriename als Zeichenkette
+ `description` – ausführliche Beschreibung (Pflichtfeld)
+ `priority` – _(optional)_ Priorität: kanonischer englischer Name (`none`, `low`, `normal`, `high`, `urgent`, `immediate`) oder lokalisierter Begriff. Standard: `"normal"`. Alle verfügbaren Werte über `get_issue_schema()` ermitteln.
+ `severity` – _(optional)_ Schweregrad: kanonischer englischer Name (`feature`, `trivial`, `text`, `tweak`, `minor`, `major`, `crash`, `block`) oder lokalisierter Begriff. Standard: `"minor"`. Alle verfügbaren Werte über `get_issue_schema()` ermitteln.
+ `handler` – _(optional)_ Benutzername des Bearbeiters (wird automatisch in eine ID aufgelöst)
+ `handler_id` – _(optional)_ numerische Benutzer-ID des Bearbeiters (Alternative zu `handler`)

**Request:**

```json
{
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "project_id": 3,
  "category": "UI",
  "description": "Tippen auf den Login-Button auf iPhone 14 / Safari 17 hat keinen Effekt.",
  "severity": "major",
  "handler": "jsmith"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "description": "Tippen auf den Login-Button auf iPhone 14 / Safari 17 hat keinen Effekt.",
  "project": { "id": 3, "name": "Webshop" },
  "category": { "id": 1, "name": "UI" },
  "status": { "id": 10, "name": "new" },
  "resolution": { "id": 10, "name": "open" },
  "priority": { "id": 30, "name": "normal" },
  "severity": { "id": 50, "name": "major" },
  "reporter": { "id": 4, "name": "jsmith" },
  "handler": { "id": 4, "name": "jsmith" },
  "created_at": "2024-11-03T09:14:22+00:00",
  "updated_at": "2024-11-03T09:14:22+00:00",
  "tags": [],
  "notes": [],
  "attachments": [],
  "relationships": [],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

**Fehler: unbekannter Schweregrad oder unbekannte Priorität**

Der Server prüft zuerst kanonische englische Namen und fällt dann auf einen Live-Enum-Lookup zurück. Ein Fehler wird nur zurückgegeben, wenn der Wert weder kanonisch noch lokalisiert erkannt wird:

> Error: Invalid severity "xyz". Valid canonical names: feature, trivial, text, tweak, minor, major, crash, block. Call get_issue_schema to see localized labels.

Mit `get_issue_schema` lassen sich alle akzeptierten Werte ermitteln – sowohl kanonische als auch lokalisierte Namen funktionieren.

---

### Statuswechsel wie in der Weboberfläche

Die Weboberfläche von MantisBT passt bei einem Statuswechsel weitere Felder an, die REST-API nicht. `update_issue` gleicht das aus:

| Änderung | Was `update_issue` ergänzt |
|---|---|
| Bearbeiter für ein Issue ohne Bearbeiter gesetzt, Status unter »zugewiesen« | Status »zugewiesen«, sofern das Projekt `auto_set_status_to_assigned` nutzt und der Workflow es erlaubt |
| Erledigt oder geschlossen ohne Lösung | Lösung »erledigt« (`fixed`) bzw. »Duplikat«, wenn das Issue als Duplikat verknüpft ist |
| Wiedereröffnet, also von erledigt auf »Rückmeldung« oder niedriger | Lösung »wiedereröffnet« |
| Status »Rückmeldung« zusammen mit `note` | Nichts, aber die Notiz kommt zuerst: Mit `reassign_on_feedback` würde MantisBT »Rückmeldung« sonst sofort beenden. Ändert der Aufruf auch `view_state`, geht die Sichtbarkeit vor und die Notiz kommt zuletzt |

Übergebene Werte haben immer Vorrang. Es gelten die Einstellungen des Projekts, in dem das Issue liegt; lassen sie sich nicht lesen, werden nur die übergebenen Felder gesendet. `dry_run` zeigt die ergänzten Werte. Lehnt MantisBT den Status »zugewiesen« ab, wird das Issue trotzdem zugewiesen und die Antwort enthält `status_error`.

`MANTIS_STATUS_AUTOMATION=false` schaltet das alles ab, dann werden genau die übergebenen Felder gesendet.

---

### Issue schließen (Status + Auflösung)

Setzt ein Issue auf erledigt. Fehlt `resolution`, setzt `update_issue` die Lösung »erledigt« (`fixed`) – für jedes andere Ergebnis angeben. Mit `MANTIS_STATUS_AUTOMATION=false` immer beide Felder setzen, sonst bleibt die Lösung »offen«.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `fields.status` – Status-Objekt mit Name
+ `fields.resolution` – Auflösungs-Objekt mit ID

> **Veraltet:** `id` ist der frühere Name von `issue_id` – er funktioniert weiter, wird aber in 2.0.0 entfernt. Ohne Issue-ID schlägt der Aufruf mit `Pass "issue_id" (the numeric issue ID).` fehl.

> **Hinweis:** Alle Enum-Felder (`status`, `priority`, `severity`, `resolution`, `reproducibility`) akzeptieren kanonische englische Namen, lokalisierte Namen oder numerische IDs. Der Server löst Namen automatisch zu IDs auf – dadurch ist die Übergabe sprachunabhängig.

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "status": { "name": "resolved" },
    "resolution": { "id": 20 }
  }
}
```

**Response (Ausschnitt):**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "status": { "id": 80, "name": "resolved" },
  "resolution": { "id": 20, "name": "fixed" },
  "updated_at": "2024-11-06T10:30:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Hinweis:** Auflösungs-ID 20 entspricht in einer Standard-MantisBT-Installation »behoben«. Mit `get_issue_schema()` die korrekte ID für die eigene Instanz prüfen.

> **Hinweis:** Die Statusänderung muss dem Status-Workflow der Instanz folgen. Lehnt MantisBT 2.29 einen Übergang ab, nennt die Fehlermeldung die erlaubten Folgestatus – zuerst einen davon setzen (den Workflow liefert `get_config`, siehe [Konfigurationsoptionen lesen](#konfigurationsoptionen-lesen)).

---

### Issue auflösen mit Begründungs-Notiz (ein Aufruf)

Ändert den Status und hängt eine Notiz mit der Begründung an – in einem einzigen `update_issue`-Aufruf, kein separates `add_note` nötig.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `fields` – zu ändernde Felder
+ `note` – Notiztext, der nach erfolgreichem Update angehängt wird
+ `note_view_state` – _(optional)_ `"public"` (Standard) oder `"private"`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "status": { "name": "resolved" },
    "resolution": { "id": 20 }
  },
  "note": "Behoben in Commit abc123 – der Touch-Event-Handler fehlte unter iOS."
}
```

**Response:** das aktualisierte Issue plus ein `note`-Objekt mit `view_url`.

> **Hinweis:** Schlägt die Notiz nach erfolgreichem Update fehl, enthält die Antwort `note_error` statt eines Fehlers für den Gesamtaufruf – dann mit `add_note` nachholen. Für eine Notiz ohne Feldänderungen direkt `add_note` verwenden.

---

### Kurze Antwort statt des ganzen Issues

Standardmäßig geben `update_issue` und `create_issue` das ganze Issue zurück, mit Beschreibung, Notizen und Historie – bei einem lebhaften Issue mehrere tausend Token. Mit `response: "short"` kommt nur zurück, was die Änderung bestätigt.

**Tool:** `update_issue` (bei `create_issue` genauso)

**Parameter:**
+ `response` – _(optional)_ `"full"` (Standard) oder `"short"`. In 2.0.0 wird `"short"` zum Standard.

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "status": { "name": "resolved" },
    "resolution": { "id": 20 }
  },
  "note": "Behoben in Commit abc123.",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login schlägt auf iOS fehl",
  "status": { "id": 80, "name": "resolved", "label": "erledigt" },
  "resolution": { "id": 20, "name": "fixed", "label": "erledigt" },
  "updated_at": "2026-11-09T13:21:00+01:00",
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "note": { "id": 4957, "view_url": "https://mantis.example.com/view.php?id=1042#bugnote4957" }
}
```

`update_issue` liefert `id`, `summary`, `status`, `resolution`, `updated_at`, `view_url` und jedes geänderte Feld; `custom_fields` und `notes` (Änderungen über `fields.notes`) sind auf die geänderten Einträge beschränkt, eine angehängte Notiz auf `id` und `view_url`. `monitors` und die `*_error`-Schlüssel erscheinen wie bei `"full"`. `create_issue` liefert `id`, `summary`, `project`, `category`, `status`, `handler`, `created_at` und `view_url`.

---

### Benutzerdefinierte Felder setzen

Schreibt Custom-Field-Werte beim Anlegen oder Aktualisieren. Dasselbe `custom_fields`-Format funktioniert bei `create_issue` und `update_issue` (dort innerhalb von `fields`).

**Tool:** `update_issue`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "custom_fields": [
      { "field": { "name": "Kunde" }, "value": "ACME Corp" },
      { "field": { "id": 3 }, "value": "2026-07-01" }
    ]
  }
}
```

> **Hinweis:** Nur die aufgeführten Custom Fields werden geändert – alle anderen bleiben unangetastet. Verfügbare Felder pro Projekt mit `get_issue_schema()` oder `get_metadata()` ermitteln. Werte sind immer Strings.

---

### Issue neu zuweisen

Ändert den Bearbeiter (Handler) eines bestehenden Issues.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `fields.handler` – Benutzer-Referenz: `{ "name": "<Benutzername>" }` oder `{ "id": <user_id> }`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "handler": { "name": "jdoe" }
  }
}
```

**Response (Ausschnitt):**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "status": { "id": 50, "name": "assigned" },
  "handler": { "id": 7, "name": "jdoe" },
  "updated_at": "2024-11-06T11:00:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Hinweis:** Hat das Issue noch keinen Bearbeiter und liegt sein Status unter »zugewiesen«, wechselt es dabei auf »zugewiesen« (`assigned`), siehe [Statuswechsel wie in der Weboberfläche](#statuswechsel-wie-in-der-weboberfläche).

---

### Fix-Version setzen

Setzt das Feld `fixed_in_version` eines Issues.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `fields.fixed_in_version` – Versions-Referenz: `{ "name": "<Versionsname>" }` oder `{ "id": <version_id> }`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "fixed_in_version": { "name": "2.1.0" }
  }
}
```

**Response (Ausschnitt):**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "fixed_in_version": { "name": "2.1.0" },
  "updated_at": "2024-11-06T11:15:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Hinweis:** Mit `get_project` und `include: ["versions"]` lassen sich gültige Versionsnamen für ein Projekt auflisten.

---

### Issue in ein anderes Projekt verschieben

Verschiebt ein Issue in ein anderes Projekt und setzt im selben Aufruf eine Kategorie des Zielprojekts. Erfordert MantisBT 2.29 oder neuer; ältere Server liefern eine entsprechende Fehlermeldung.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `move_to_project` – Zielprojekt als `{ "id": <project_id> }` oder `{ "name": "<Projektname>" }`
+ `fields` – _(optional)_ Felder, die nach dem Verschieben geändert werden, z. B. Kategorie oder Version des Zielprojekts
+ `note` – _(optional)_ Notiz, die nach dem Verschieben angehängt wird

**Anfrage:**

```json
{
  "issue_id": 1042,
  "move_to_project": { "id": 12 },
  "fields": { "category": { "name": "Backend" } },
  "note": "Gehört ins Backend-Projekt.",
  "response": "short"
}
```

**Antwort:**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "project": { "id": 12, "name": "Backend Services" },
  "category": { "id": 31, "name": "Backend" },
  "status": { "id": 50, "name": "assigned" },
  "resolution": { "id": 10, "name": "open" },
  "updated_at": "2024-11-06T11:30:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "note": { "id": 5521, "view_url": "https://mantis.example.com/view.php?id=1042#bugnote5521" }
}
```

> **Hinweis:** Das Verschieben läuft vor allen anderen Schritten. Scheitert es (etwa weil `move_bug_threshold` im aktuellen oder `report_bug_threshold` im Zielprojekt fehlt), wird nichts weiter geändert. Scheitern danach die Felder, meldet die Antwort `fields_error` – das Verschieben dann nicht wiederholen. Die Schritte laufen in der Reihenfolge Verschieben, Felder, Beobachter, Notiz; ein späterer Fehler wird inline gemeldet (`fields_error`, `notes_error`, `monitors_error`, `note_error`).

---

## Notizen

### Notizen eines Issues abrufen

Ruft nur die Notizen eines Issues über serverseitige Feldprojektion ab. Dies ist die bevorzugte Alternative zum veralteten `list_notes`-Tool.

**Tool:** `get_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `select` – `"id,notes"` (`id` einschließen, damit `view_url` auch bei Projektionen immer gesetzt wird)

**Request:**

```json
{
  "issue_id": 1042,
  "select": "id,notes"
}
```

**Response:**

```json
{
  "id": 1042,
  "notes": [
    {
      "id": 88,
      "reporter": { "id": 7, "name": "jdoe" },
      "text": "In Version 2.0.3 reproduziert. Ursache in der Auth-Middleware identifiziert.",
      "view_state": { "id": 10, "name": "public" },
      "created_at": "2024-11-05T14:02:11+00:00",
      "view_url": "https://mantis.example.com/view.php?id=1042#bugnote88"
    }
  ],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Veraltet:** `list_notes` wird in 2.0.0 entfernt – stattdessen `get_issue` mit `select: "id,notes"` wie oben gezeigt verwenden.

---

### Öffentliche Notiz hinzufügen

Fügt eine öffentlich sichtbare Notiz zu einem Issue hinzu.

**Tool:** `add_note`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `text` – Inhalt der Notiz
+ `view_state` – _(optional)_ `"public"` (Standard) oder `"private"`

**Request:**

```json
{
  "issue_id": 1042,
  "text": "In Version 2.0.3 reproduziert. Ursache in der Auth-Middleware identifiziert."
}
```

**Response:**

```json
{
  "id": 88,
  "reporter": { "id": 7, "name": "jdoe" },
  "text": "In Version 2.0.3 reproduziert. Ursache in der Auth-Middleware identifiziert.",
  "view_state": { "id": 10, "name": "public" },
  "created_at": "2024-11-05T14:02:11+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042#bugnote88"
}
```

---

### Private Notiz hinzufügen

Fügt eine Notiz hinzu, die nur für Entwickler und Manager sichtbar ist.

**Tool:** `add_note`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `text` – Inhalt der Notiz
+ `view_state` – `"private"`

**Request:**

```json
{
  "issue_id": 1042,
  "text": "Intern: Ursache ist das nicht erneuerte Session-Token.",
  "view_state": "private"
}
```

**Response:**

```json
{
  "id": 89,
  "reporter": { "id": 7, "name": "jdoe" },
  "text": "Intern: Ursache ist das nicht erneuerte Session-Token.",
  "view_state": { "id": 50, "name": "private" },
  "created_at": "2024-11-05T14:05:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042#bugnote89"
}
```

---

### Notiz mit Screenshot hinzufügen

Fügt eine Notiz hinzu und hängt Dateien direkt an die Notiz. MantisBT zeigt sie dann unter dem Kommentar statt nur in der Dateiliste des Issues.

**Tool:** `add_note`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `text` – Inhalt der Notiz
+ `files` – Liste von Dateien; jeweils mit `file_path` (bevorzugt, eine lokale Datei) oder `content` (Base64) + `filename`, optional `content_type`

Für `file_path` gelten dieselben Regeln wie bei `upload_file`: über HTTP gesperrt, außer `MANTIS_UPLOAD_DIR` ist gesetzt, und bei Anfragen mit eigenem MantisBT-API-Key.

**Request:**

```json
{
  "issue_id": 1042,
  "text": "Fehler nach dem Login, siehe Screenshot.",
  "files": [
    { "file_path": "/home/jdoe/screenshots/login-fehler.png", "content_type": "image/png" }
  ]
}
```

**Response:**

```json
{
  "id": 91,
  "reporter": { "id": 7, "name": "jdoe" },
  "text": "Fehler nach dem Login, siehe Screenshot.",
  "view_state": { "id": 10, "name": "public" },
  "created_at": "2024-11-05T14:10:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042#bugnote91",
  "attached_files": ["login-fehler.png"]
}
```

> **Hinweis:** MantisBT lehnt Dateien ab, wenn der Nutzer keine Dateien hochladen darf oder die Notiz moderiert werden muss.

---

### Notiz löschen

Entfernt eine Notiz dauerhaft von einem Issue.

**Tool:** `delete_note`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `note_id` – numerische Notiz-ID (aus `get_issue`)

**Request:**

```json
{
  "issue_id": 1042,
  "note_id": 88
}
```

**Response:**

```
"Note #88 deleted from issue #1042."
```

> **Hinweis:** Diese Aktion ist dauerhaft und kann nicht rückgängig gemacht werden.

---

### Notiz ändern

Bearbeitet Text und/oder Sichtbarkeit einer bestehenden Notiz über `update_issue`. Die Notiz-ID stammt aus `get_issue`. Mindestens eines von `text` oder `view_state` muss angegeben werden. Mehrere Notizen können in einem Aufruf bearbeitet werden.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `fields.notes` – Array von Notiz-Änderungen: `{ id, text?, view_state? }`; ein weggelassenes `view_state` behält die aktuelle Sichtbarkeit der Notiz

**Request:** _(nur Text ändern)_

```json
{
  "issue_id": 1042,
  "fields": {
    "notes": [
      { "id": 88, "text": "Auf Version 2.0.4 reproduziert – Null-Check in der Auth-Middleware fehlt." }
    ]
  }
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login-Button reagiert auf Mobile Safari nicht",
  "notes": [
    {
      "id": 88,
      "text": "Auf Version 2.0.4 reproduziert – Null-Check in der Auth-Middleware fehlt.",
      "view_state": { "id": 10, "name": "public" },
      "updated_at": "2024-11-06T12:00:00+00:00"
    }
  ],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Hinweis:** Unbekannte Notiz-IDs werden vor dem Schreiben abgelehnt. Hat MantisBT eine Änderung nicht übernommen, enthält die Antwort `notes_error` mit Details statt den gesamten Aufruf abzubrechen – nur wenn die Notizbearbeitung die einzige angeforderte Änderung war, wird ein Fehler zurückgegeben. Zum Hinzufügen einer neuen Notiz den `note`-Parameter oder `add_note` verwenden.

---

## Dateianhänge

### Lokale Datei hochladen

Hängt eine Datei aus dem lokalen Dateisystem an ein Issue an.

**Tool:** `upload_file`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `file_path` – absoluter Pfad zur Datei

**Request:**

```json
{
  "issue_id": 1042,
  "file_path": "/home/user/screenshots/login-fehler.png"
}
```

**Response:**

```json
{
  "id": 101,
  "file_name": "login-fehler.png",
  "size": 14523,
  "content_type": "image/png"
}
```

> **Hinweis:** Falls die MantisBT-Instanz keine Datei-Metadaten zurückgibt, lautet die Response `{ "success": true }`.

> **Hinweis:** Wenn `MANTIS_UPLOAD_DIR` gesetzt ist, muss `file_path` auf eine Datei innerhalb dieses Verzeichnisses zeigen. Pfade außerhalb des Verzeichnisses, Path-Traversal-Versuche (`../`) und symbolische Links, die nach außen führen, werden mit einem Fehler abgelehnt. Das Setzen wird auch im stdio-Modus empfohlen, damit eine Prompt Injection im Tickettext das Modell nicht dazu bringen kann, beliebige lokale Dateien hochzuladen; ab 2.0.0 setzt `file_path` die Variable voraus. Über den HTTP-Transport ist `file_path` deaktiviert, solange `MANTIS_UPLOAD_DIR` nicht gesetzt ist, und für Aufrufer mit eigenem MantisBT-Key immer (das Upload-Verzeichnis teilen sich alle Aufrufer) – die Datei stattdessen per `content` (Base64) senden. Siehe [Sicherheitshinweise](../README.de.md#sicherheitshinweise).

---

### Dateiinhalt hochladen (Base64)

Hängt eine Datei an, indem ihr base64-kodierter Inhalt direkt übergeben wird. Nur als **Fallback** verwenden, wenn die Datei nicht über einen Pfad im Server-Dateisystem erreichbar ist (z.B. im Speicher erzeugte Daten oder Dateien, die nur auf der Client-Seite vorliegen). `file_path` bevorzugen, wenn die Datei auf der Festplatte existiert – der Server liest und kodiert sie automatisch. Über den HTTP-Transport darf eine Anfrage standardmäßig höchstens 64 MB groß sein, das reicht für Dateien bis etwa 48 MB; `MCP_HTTP_MAX_BODY_SIZE` ändert die Grenze.

**Tool:** `upload_file`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `content` – base64-kodierter Dateiinhalt
+ `filename` – Dateiname inklusive Erweiterung (erforderlich bei Verwendung von `content`)
+ `content_type` – _(optional)_ MIME-Typ
+ `description` – _(optional)_ Beschreibung des Anhangs

**Request:**

```json
{
  "issue_id": 1042,
  "content": "iVBORw0KGgoAAAANSUhEUgAA...",
  "filename": "screenshot.png",
  "content_type": "image/png",
  "description": "Login-Fehler auf mobilem Safari"
}
```

**Response:**

```json
{
  "id": 101,
  "file_name": "screenshot.png",
  "size": 14523,
  "content_type": "image/png"
}
```

> **Hinweis:** Falls die MantisBT-Instanz keine Datei-Metadaten zurückgibt, lautet die Response `{ "success": true }`.

---

### Anhänge auflisten

Gibt alle Dateianhänge eines Issues über serverseitige Feldprojektion zurück. Jeder Anhang enthält eine `download_url`, die über den MantisBT-File-Download-Endpoint aufgebaut wird.

**Tool:** `get_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `select` – `"id,attachments"`

**Request:**

```json
{
  "issue_id": 1042,
  "select": "id,attachments"
}
```

**Response:**

```json
{
  "id": 1042,
  "attachments": [
    {
      "id": 23,
      "filename": "login-error.png",
      "size": 42318,
      "content_type": "image/png",
      "created_at": "2024-11-05T15:30:00+00:00",
      "reporter": { "id": 4, "name": "jsmith" },
      "download_url": "https://mantis.example.com/file_download.php?file_id=23&type=bug"
    }
  ],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Veraltet:** `list_issue_files` wird in 2.0.0 entfernt – stattdessen `get_issue` mit `select: "id,attachments"` wie oben gezeigt verwenden.

---

### Anhang lesen

Liefert den Inhalt eines Anhangs, etwa eines Logs oder Screenshots. Das geht auch bei Dateien, die an einer Notiz hängen; ihre IDs stehen in `notes[].attachments`.

**Tool:** `get_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `file_id` – Anhang-ID (aus `get_issue`, Felder `attachments` und `notes[].attachments`); nicht mit `issue_ids` oder `select` kombinierbar

**Request:**

```json
{
  "issue_id": 1042,
  "file_id": 24
}
```

**Response:** zwei Inhaltsblöcke – zuerst die Metadaten:

```json
{
  "id": 24,
  "filename": "error.log",
  "size": 58,
  "content_type": "text/plain",
  "created_at": "2024-11-05T15:32:00+00:00",
  "reporter": { "id": 4, "name": "jsmith" },
  "download_url": "https://mantis.example.com/file_download.php?file_id=24&type=bug"
}
```

danach der Inhalt:

```
2024-11-05 15:29:58 ERROR Login failed: token has expired
```

| Datei | Rückgabe |
|---|---|
| PNG, JPEG, GIF, WebP bis 2 MB | Bild |
| Textdateien bis 100 KB (UTF-8 oder Windows-1252) | Text |
| Größere Dateien, andere Formate wie PDF oder ZIP, leere Dateien | nur Metadaten, mit dem Grund in `content_omitted` |

> **Hinweis:** Dateien über der Grenze werden gar nicht erst von MantisBT geladen. Zum Ansehen `download_url` in einem Browser öffnen, in dem du bei MantisBT angemeldet bist.

> **Hinweis:** Anhänge schreibt, wer in deinem MantisBT melden oder kommentieren darf. Behandle ihren Inhalt als nicht vertrauenswürdige Eingabe, siehe [Sicherheitshinweise](../README.de.md#sicherheitshinweise).

---

### Anhang löschen

Löscht einen Anhang eines Issues dauerhaft. Erfordert MantisBT 2.29 oder neuer; ältere Server liefern eine entsprechende Fehlermeldung. Das Tool ist ausgeblendet, wenn der Server mit `MANTIS_DISABLE_DESTRUCTIVE=true` läuft.

**Tool:** `delete_file`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `file_id` – Anhang-ID (aus `get_issue`, Feld `attachments`)

**Anfrage:**

```json
{
  "issue_id": 1042,
  "file_id": 23
}
```

**Antwort:**

```
Attachment #23 deleted from issue #1042.
```

---

## Verknüpfungen

### Als Duplikat markieren

Verknüpft Issue A als Duplikat von Issue B.

**Tool:** `add_relationship`

**Parameter:**
+ `issue_id` – ID des Duplikat-Issues (A)
+ `target_id` – ID des ursprünglichen Issues (B)
+ `type_name` – `"duplicate_of"`
+ `response` – _(optional)_ `"short"`: nur das Quell-Issue und die neue Beziehung. Der Standard `"full"` liefert das ganze Quell-Issue samt Historie; ab 2.0.0 ist `"short"` der Standard.

**Request:**

```json
{
  "issue_id": 1055,
  "target_id": 1042,
  "type_name": "duplicate_of",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1055,
  "summary": "Login schlägt nach Passwort-Reset fehl",
  "view_url": "https://mantis.example.com/view.php?id=1055",
  "relationship": {
    "id": 5,
    "type": { "id": 0, "name": "duplicate-of", "label": "duplicate of" },
    "issue": { "id": 1042, "summary": "Session-Token wird nicht erneuert" }
  }
}
```

---

### Als verwandt verknüpfen

Erstellt eine nicht-direktionale »verwandt mit«-Verknüpfung zwischen zwei Issues.

**Tool:** `add_relationship`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `target_id` – numerische ID des verwandten Issues
+ `type_name` – `"related_to"`
+ `response` – _(optional)_ `"short"`: nur das Quell-Issue und die neue Beziehung. Der Standard `"full"` liefert das ganze Quell-Issue samt Historie; ab 2.0.0 ist `"short"` der Standard.

**Request:**

```json
{
  "issue_id": 1042,
  "target_id": 1038,
  "type_name": "related_to",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Session-Token wird nicht erneuert",
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "relationship": {
    "id": 6,
    "type": { "id": 1, "name": "related-to", "label": "related to" },
    "issue": { "id": 1038, "summary": "Endpunkt zum Erneuern des Tokens fehlt" }
  }
}
```

---

### Blockier-Verknüpfung setzen

Markiert Issue A als blockierend für Issue B (B kann nicht fortgeführt werden, bis A erledigt ist). Die Richtung ist entscheidend – sorgfältig lesen.

**Tool:** `add_relationship`

**Parameter:**
+ `issue_id` – ID des blockierenden Issues (A)
+ `target_id` – ID des blockierten Issues (B)
+ `type_name` – `"child_of"` (A blockiert B; Alias `"blocks"`) oder `"parent_of"` (A hängt von B ab; Alias `"depends_on"`)
+ `response` – _(optional)_ `"short"`: nur das Quell-Issue und die neue Beziehung. Der Standard `"full"` liefert das ganze Quell-Issue samt Historie; ab 2.0.0 ist `"short"` der Standard.

**Beispiel – A blockiert B:**

**Request:**

```json
{
  "issue_id": 1038,
  "target_id": 1042,
  "type_name": "child_of",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1038,
  "summary": "Endpunkt zum Erneuern des Tokens fehlt",
  "view_url": "https://mantis.example.com/view.php?id=1038",
  "relationship": {
    "id": 7,
    "type": { "id": 3, "name": "child-of", "label": "child of" },
    "issue": { "id": 1042, "summary": "Session-Token wird nicht erneuert" }
  }
}
```

Akzeptierte Werte für `type_name`:
+ `duplicate_of` / `has_duplicate`
+ `related_to` / `related-to`
+ `parent_of` / `parent-of` / `depends_on`
+ `child_of` / `child-of` / `blocks`

> **Hinweis:** »A `child_of` B« bedeutet, dass A B blockiert. »A `parent_of` B« bedeutet, dass A von B abhängt (B muss zuerst erledigt sein). Die Aliase `depends_on` (→ `parent_of`) und `blocks` (→ `child_of`) werden ebenfalls akzeptiert. Strich-Varianten (z.B. `related-to`, `parent-of`) funktionieren gleichermaßen. Eine falsche Richtung kehrt die Abhängigkeit um.

---

### Verknüpfung entfernen

Entfernt eine Verknüpfung von einem Issue.

**Schritt 1 – Verknüpfungs-ID ermitteln:**

**Tool:** `get_issue`

**Request:**

```json
{
  "issue_id": 1042
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "relationships": [
    { "id": 5, "type": { "id": 0, "name": "duplicate of" }, "issue": { "id": 1055 } }
  ]
}
```

`relationships[].id` aus der Antwort lesen.

**Schritt 2 – Verknüpfung entfernen:**

**Tool:** `remove_relationship`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `relationship_id` – numerische Verknüpfungs-ID aus Schritt 1

**Request:**

```json
{
  "issue_id": 1042,
  "relationship_id": 5
}
```

**Response:**

```json
{ "success": true }
```

> **Hinweis:** `relationship_id` ist die ID des Verknüpfungsdatensatzes selbst – nicht die Typ-ID und nicht die ID des Ziel-Issues.

---

## Tags

### Tags via update_issue ändern

Hängt Tags an ein Issue an und/oder entfernt sie in einem einzigen `update_issue`-Aufruf. `fields` darf entfallen. Namen werden ohne Rücksicht auf Groß-/Kleinschreibung abgeglichen, die Tag-ID muss also nicht vorher ermittelt werden.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `add_tags` – _(optional)_ Array aus `{ "name": "..." }` oder `{ "id": N }`; unbekannte Namen werden angelegt, wenn die Zugriffsstufe `tag_create_threshold` erreicht ist
+ `remove_tags` – _(optional)_ Array aus `{ "name": "..." }` oder `{ "id": N }`; nicht angehängte Tags stehen in `not_attached`

**Request:**

```json
{
  "issue_id": 1042,
  "add_tags": [{ "name": "regression" }],
  "remove_tags": [{ "name": "needs-review" }],
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "view_url": "https://your-mantis.example.com/view.php?id=1042",
  "tags": {
    "added": [{ "id": 17, "name": "regression" }],
    "removed": [{ "id": 14, "name": "needs-review" }],
    "not_attached": [],
    "current": [{ "id": 17, "name": "regression" }]
  }
}
```

> **Hinweis:** `added` nennt auch angeforderte Tags, die das Issue bereits hatte. Klappt nur ein Teil der Änderungen, enthält die Antwort zusätzlich `tags_error`.

---

### Tags per Name anhängen

> **Veraltet:** stattdessen `update_issue` mit `add_tags` verwenden – `attach_tags` wird in 2.0.0 entfernt.

Hängt einen oder mehrere Tags per Name an ein Issue an. Unbekannte Tag-Namen werden automatisch angelegt.

**Tool:** `attach_tags`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `tags` – Array von Tag-Objekten; `{name: "..."}` für Referenz per Name oder `{id: N}` für Referenz per ID

**Request:**

```json
{
  "issue_id": 1042,
  "tags": [
    { "name": "needs-review" },
    { "name": "regression" }
  ]
}
```

**Response:**

```
"Tags successfully attached to issue #1042."
```

---

### Tag entfernen

> **Veraltet:** stattdessen `update_issue` mit `remove_tags` verwenden – `detach_tag` wird in 2.0.0 entfernt.

Entfernt einen Tag von einem Issue. Erfordert die numerische Tag-ID.

**Schritt 1 – Tag-ID ermitteln:**

**Tool:** `get_issue`

**Request:**

```json
{
  "issue_id": 1042
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login-Button auf mobilem Safari reagiert nicht",
  "tags": [
    { "id": 14, "name": "needs-review" },
    { "id": 17, "name": "regression" }
  ]
}
```

`tags[].id` aus der Antwort lesen.

**Schritt 2 – Tag entfernen:**

**Tool:** `detach_tag`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `tag_id` – numerische Tag-ID aus Schritt 1

**Request:**

```json
{
  "issue_id": 1042,
  "tag_id": 14
}
```

**Response:**

```
"Tag #14 successfully removed from issue #1042."
```

> **Hinweis:** `detach_tag` erfordert eine numerische ID, keinen Tag-Namen. Es gibt keine Suche per Name – die ID muss immer zuerst über `get_issue` oder `list_tags` abgerufen werden.

---

## Monitore (Beobachter)

### Beobachter via update_issue ändern

Fügt Beobachter (Monitore) eines Issues hinzu und/oder entfernt sie in einem einzigen `update_issue`-Aufruf. `fields` darf entfallen – es genügt `add_monitors`, `remove_monitors` oder beides. Namen werden ohne Rücksicht auf Groß-/Kleinschreibung abgeglichen.

**Tool:** `update_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `add_monitors` – _(optional)_ Array von MantisBT-Login-Namen, die als Beobachter eingetragen werden sollen
+ `remove_monitors` – _(optional)_ Array von MantisBT-Login-Namen, die aus den Beobachtern entfernt werden sollen; Namen, die das Issue nicht beobachten, werden still übergangen
+ Ein Name in beiden Arrays wird abgelehnt.

**Request:** _(einen Beobachter hinzufügen)_

```json
{
  "issue_id": 1042,
  "add_monitors": ["jsmith"]
}
```

**Response:**

```json
{
  "id": 1042,
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "monitors": {
    "added": ["jsmith"],
    "current": ["asmith", "jsmith"]
  }
}
```

**Request:** _(einen Beobachter entfernen)_

```json
{
  "issue_id": 1042,
  "remove_monitors": ["jsmith"]
}
```

**Response:**

```json
{
  "id": 1042,
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "monitors": {
    "removed": ["jsmith"],
    "not_monitoring": [],
    "current": ["asmith"]
  }
}
```

`monitors.current` listet stets alle verbleibenden Beobachter. `monitors.added` enthält erfolgreich hinzugefügte, `monitors.removed` erfolgreich entfernte Namen; `monitors.not_monitoring` enthält Namen, die das Issue nicht beobachtet haben und daher übersprungen wurden. Andere Benutzer hinzuzufügen oder zu entfernen erfordert die Zugriffsstufe `monitor_add_others_bug_threshold` bzw. `monitor_delete_others_bug_threshold`. Die Schritte laufen nacheinander – Verschieben, `fields`, Beobachter, `note`. Sobald einer davon geklappt hat, wird ein späterer Fehler in der Antwort als `fields_error`, `notes_error`, `monitors_error` bzw. `note_error` gemeldet (nichts wird zurückgenommen); nur wenn alle angeforderten Schritte fehlschlagen, liefert der Aufruf einen Fehler. Gelingt nur ein Teil der Änderungen an den Beobachtern, enthält die Antwort sowohl `monitors` als auch `monitors_error`.

---

### Beobachter hinzufügen (veraltet)

> **Veraltet:** stattdessen `update_issue` mit `add_monitors` verwenden – `add_monitor` wird in 2.0.0 entfernt.

Abonniert einen Benutzer für Benachrichtigungen zu einem Issue.

**Tool:** `add_monitor`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `username` – MantisBT-Login-Name

**Request:**

```json
{
  "issue_id": 1042,
  "username": "jsmith"
}
```

**Response:**

```json
{
  "success": true,
  "monitors": ["asmith", "jsmith"]
}
```

`monitors` listet alle Benutzer, die das Issue jetzt beobachten. Ist der Benutzer bereits Beobachter, ändert sich nichts, und der Aufruf gelingt trotzdem. Andere Benutzer hinzuzufügen erfordert die Zugriffsstufe `monitor_add_others_bug_threshold`.

---

### Beobachter entfernen (veraltet)

> **Veraltet:** stattdessen `update_issue` mit `remove_monitors` verwenden – `remove_monitor` wird in 2.0.0 entfernt.

Deabonniert einen Benutzer von Benachrichtigungen zu einem Issue.

**Tool:** `remove_monitor`

**Parameter:**
+ `issue_id` – numerische Issue-ID
+ `username` – MantisBT-Login-Name (Groß-/Kleinschreibung egal)

**Request:**

```json
{
  "issue_id": 1042,
  "username": "jsmith"
}
```

**Response:**

```json
{
  "success": true,
  "removed": true,
  "monitors": ["asmith"]
}
```

`monitors` listet die Benutzer, die das Issue weiterhin beobachten. War `jsmith` gar kein Beobachter, ändert sich nichts, und die Antwort enthält `"removed": false` sowie eine `message`. Andere Benutzer zu entfernen erfordert die Zugriffsstufe `monitor_delete_others_bug_threshold`; fehlt sie, liefert das Tool einen Fehler.

---

## Semantische Suche

> **Hinweis:** Alle Tools in diesem Abschnitt erfordern `MANTIS_SEARCH_ENABLED=true` in der Server-Konfiguration und das Paket `@huggingface/transformers`, das nicht mit dem Server installiert wird – wie es nachinstalliert wird, steht unter [Semantische Suche im README](../README.de.md#semantische-suche-optional).

> **Hinweis:** Über den HTTP-Transport ist die semantische Suche für Aufrufer mit eigenem MantisBT-Schlüssel (`MCP_HTTP_AUTH_MODE=mantis-key` oder ein `X-Mantis-Api-Key`-Header) nicht verfügbar – der Suchindex wird mit `MANTIS_API_KEY` aufgebaut und gilt je Serverinstanz gemeinsam. `search_issues`, `rebuild_search_index` und `get_search_index_status` liefern dann einen Fehler. Siehe [HTTP-Modus im README](../README.de.md#http-modus).

### Initialen Index aufbauen

Baut den vollständigen Vektor-Suchindex von Grund auf neu auf. Einmalig nach der Aktivierung der semantischen Suche ausführen.

Der Server baut den Index außerdem von selbst neu auf, wenn er mit einem anderen Embedding-Modell oder auf andere Weise erstellt wurde – nach einer Änderung von `MANTIS_SEARCH_MODEL` oder nach einem Update, das die Art der Einbettung ändert. Ein vollständiger Neuaufbau von 7.700 Issues dauerte mit dem Standard von 1 Thread etwa 6 Minuten, mit `MANTIS_SEARCH_THREADS=4` keine 3 Minuten.

**Tool:** `rebuild_search_index`

**Parameter:**
+ `full` – auf `true` setzen, um den bestehenden Index vor dem Aufbau zu leeren

**Request:**

```json
{
  "full": true
}
```

**Response:**

```json
{
  "indexed": 312,
  "skipped": 0,
  "removed": 0,
  "total": 312,
  "duration_ms": 48203
}
```

---

### Inkrementelles Index-Update

Aktualisiert den Index mit Issues, die seit der letzten Synchronisation hinzugekommen oder geändert wurden. Schneller als ein vollständiger Neuaufbau: Nur die seitdem geänderten Issues werden abgerufen und neu eingebettet.

Es synchronisiert immer nur ein Serverprozess den gemeinsamen Index. Läuft bereits eine Synchronisation in einem anderen Prozess (etwa einer anderen Client-Sitzung), gibt das Tool einen Fehler zurück – nach deren Ende einfach erneut aufrufen. Eine auf `project_id` beschränkte Synchronisation entfernt nichts und verschiebt `last_synced_at` nicht, damit Änderungen in anderen Projekten beim nächsten Sync trotzdem erfasst werden. Eine Synchronisation über alle Projekte entfernt außerdem Issues, die in MantisBT gelöscht wurden oder die das Konto nicht mehr sehen darf (`removed`); dafür listet sie die sichtbaren Issue-IDs auf, rund 1 s für 7.800 Issues. Wurde der Index mit einem anderen Embedding-Modell oder einer anderen Version erstellt, baut der Sync ihn für alle Projekte neu auf, auch mit `project_id`.

**Tool:** `rebuild_search_index`

**Parameter:**
+ `project_id` – _(optional)_ auf ein einzelnes Projekt beschränken
+ `full` – weglassen oder auf `false` setzen für den inkrementellen Modus

**Request:**

```json
{
  "project_id": 3
}
```

**Response:**

```json
{
  "indexed": 14,
  "skipped": 0,
  "removed": 0,
  "total": 312,
  "duration_ms": 2104
}
```

---

### Index-Status prüfen

Gibt die Anzahl der indizierten Issues, die Gesamtanzahl der Issues und den Zeitstempel der letzten Synchronisation zurück. `last_synced_at` ist das jüngste `updated_at`, das der MantisBT-Server bei dieser Synchronisation gemeldet hat (Serverzeit), und kann daher vor dem tatsächlichen Zeitpunkt der Synchronisation liegen.

**Tool:** `get_metadata`

**Parameter:** _(keine)_

**Request:**

```json
{}
```

**Response (relevanter Ausschnitt):**

```json
{
  "projects": 24,
  "tags": 15,
  "byProject": { "3": { "name": "Webshop", "users": 8, "versions": 12, "categories": 4 } },
  "cached_at": "2026-03-27T09:00:00.000Z",
  "ttl_seconds": 82800,
  "search_index": {
    "summary": "312/312 (100 %)",
    "indexed": 312,
    "total": 312,
    "percent": 100,
    "last_synced_at": "2024-11-05T14:00:00+01:00"
  }
}
```

> **Veraltet:** `get_search_index_status` wird in 2.0.0 entfernt – stattdessen `get_metadata` (Feld `search_index`) wie oben gezeigt verwenden.

> **Hinweis:** Bei einem eigenen MantisBT-Schlüssel des Aufrufers über HTTP lässt `get_metadata` `search_index` ganz weg (siehe den Hinweis am Anfang dieses Abschnitts).

---

### Nach Bedeutung suchen

Findet Issues, die einem natürlichsprachigen Suchbegriff semantisch ähnlich sind, kombiniert mit einer Stichwortsuche, damit auch exakte Begriffe (Bezeichner, Fehlercodes, Versionsnummern) gefunden werden. Gibt Issue-IDs und Relevanz-Scores zurück. `score` ist die semantische Ähnlichkeit; die Reihenfolge folgt der kombinierten Rangfolge, ein Ergebnis mit exaktem Stichworttreffer kann also vor einem mit höherem `score` stehen. Issues, die eine Kennung aus der Anfrage vollständig enthalten – eine Auftragsnummer, eine CVE, eine Version, einen Code-Bezeichner wie `MANTIS_SEARCH_DIR` –, stehen vor allen anderen, es sei denn, die Kennung kommt in mehr als 20 Issues vor.

**Tool:** `search_issues`

**Parameter:**
+ `query` – Suchanfrage in natürlicher Sprache
+ `top_n` – _(optional)_ Anzahl zurückzugebender Ergebnisse; Standard 10
+ `created_after`, `created_before`, `updated_after`, `updated_before` – _(optional)_ ISO-8601-Zeitstempel (exklusiv); nur Issues, die in diesem Zeitraum erstellt oder aktualisiert wurden, werden zurückgegeben. Der Filter wird auf die `top_n` besten Treffer angewendet, es können also weniger Ergebnisse zurückkommen
+ `highlight` – _(optional)_ bei `true` werden keyword-basierte Ausschnitte je Ergebnis ergänzt; Standard `false`

**Request:**

```json
{
  "query": "Authentifizierung schlägt nach Passwort-Reset fehl",
  "top_n": 5
}
```

**Response:**

```json
[
  { "id": 1042, "score": 0.91, "view_url": "https://mantis.example.com/view.php?id=1042" },
  { "id": 987,  "score": 0.84, "view_url": "https://mantis.example.com/view.php?id=987" },
  { "id": 1015, "score": 0.79, "view_url": "https://mantis.example.com/view.php?id=1015" }
]
```

> **Hinweis:** Die semantische Suche gibt die top-N ähnlichsten Issues zurück – vollständige Treffergarantie besteht nicht. Sie eignet sich nicht für Abfragen wie »alle Issues zu Thema X auflisten«. Ausnahme ist die Suche nach einer seltenen Kennung: Die Issues, die sie enthalten, stehen vorn (siehe unten), mit ausreichend großem `top_n` werden also alle aufgelistet.

---

### Nach einer Kennung suchen

Eine Suche nach einer Auftragsnummer, einer CVE, einer Version oder einem Code-Bezeichner listet alle Issues, die sie vollständig enthalten, vor allen anderen Ergebnissen. Kennungen werden an ihrer Form erkannt: ein Unterstrich, ein Großbuchstabe mitten im Wort, Buchstaben mit Ziffern, fünf oder mehr Ziffern oder mit `-` `.` `:` `/` verbundene Teile mit einer Ziffer. `1.15` trifft nicht `1.15.2`, und `CVE-2026-1234` trifft nicht `CVE-2026-12345`. Gewöhnliche Wörter und kurze Zahlen behalten die kombinierte Rangfolge, ebenso eine Kennung, die in mehr als 20 Issues vorkommt.

**Tool:** `search_issues`

**Request:**

```json
{
  "query": "CVE-2026-1234",
  "top_n": 5
}
```

**Response:**

```json
[
  { "id": 2210, "score": 0.58, "view_url": "https://mantis.example.com/view.php?id=2210" },
  { "id": 2211, "score": 0.47, "view_url": "https://mantis.example.com/view.php?id=2211" },
  { "id": 2084, "score": 0.65, "view_url": "https://mantis.example.com/view.php?id=2084" },
  { "id": 1977, "score": 0.63, "view_url": "https://mantis.example.com/view.php?id=1977" },
  { "id": 2150, "score": 0.61, "view_url": "https://mantis.example.com/view.php?id=2150" }
]
```

Die Issues 2210 und 2211 enthalten `CVE-2026-1234` und stehen vorn, obwohl Issue 2084 den höheren `score` hat.

---

### Suche mit Felderweiterung

Reichert Suchergebnisse mit bestimmten Feldern aus MantisBT an. Ohne `select` werden nur `id` und Score zurückgegeben.

**Tool:** `search_issues`

**Parameter:**
+ `query` – Suchanfrage in natürlicher Sprache
+ `top_n` – _(optional)_ Anzahl der Ergebnisse
+ `select` – kommagetrennte Feldnamen, die für jedes Ergebnis abgerufen werden
+ `highlight` – _(optional)_ bei `true` werden keyword-basierte Ausschnitte je Ergebnis ergänzt; Standard `false`

**Request:**

```json
{
  "query": "Authentifizierung schlägt nach Passwort-Reset fehl",
  "top_n": 10,
  "select": "id,summary,status,handler"
}
```

**Response:**

```json
[
  {
    "id": 1042,
    "score": 0.91,
    "summary": "Login button unresponsive on mobile Safari",
    "status": { "id": 50, "name": "assigned" },
    "handler": { "id": 7, "name": "jdoe" },
    "view_url": "https://mantis.example.com/view.php?id=1042"
  }
  // ...
]
```

> **Hinweis:** Die Verwendung von `select` löst für jedes Ergebnis zusätzliche API-Aufrufe an MantisBT aus. `top_n` bei Verwendung der Felderweiterung klein halten, um übermäßige Anfragen zu vermeiden.

---

### Suche mit Keyword-Highlights

Zeigt, welcher Teil eines Issues mit der Suchanfrage übereinstimmt. Jedes Ergebnis, das lexikalisch mit der Anfrage übereinstimmt, erhält ein `highlights`-Feld mit fett hervorgehobenen Ausschnitten. Highlights sind keyword-basiert (lexikalisch), nicht semantisch – Ergebnisse ohne lexikalische Übereinstimmung haben kein `highlights`-Feld.

**Tool:** `search_issues`

**Parameter:**
+ `query` – Suchanfrage in natürlicher Sprache
+ `top_n` – _(optional)_ Anzahl der Ergebnisse; Standard 10
+ `highlight` – auf `true` setzen, um Highlights zu aktivieren

**Request:**

```json
{
  "query": "Login-Fehler nach Passwort-Reset",
  "top_n": 5,
  "highlight": true
}
```

**Response:**

```json
[
  {
    "id": 1042,
    "score": 0.91,
    "view_url": "https://mantis.example.com/view.php?id=1042",
    "highlights": {
      "summary": "**Login**-Button reagiert nach **Passwort**-**Reset** auf Mobile Safari nicht",
      "description": "…Benutzer tippt auf **Login** und es passiert nichts. Reproduzierbar nach einem **Passwort**-**Reset**-Vorgang…"
    }
  },
  {
    "id": 987,
    "score": 0.84,
    "view_url": "https://mantis.example.com/view.php?id=987",
    "highlights": {
      "summary": "**Login** schlägt mit 401 fehl – Token ungültig"
    }
  },
  {
    "id": 1015,
    "score": 0.79,
    "view_url": "https://mantis.example.com/view.php?id=1015"
  }
]
```

> **Hinweis:** Nur Ergebnisse mit mindestens einer Keyword-Übereinstimmung in `summary` oder `description` erhalten ein `highlights`-Feld. Der `description`-Ausschnitt umfasst ca. 300 Zeichen, zentriert um den ersten Treffer. Wenn zusätzlich `select` gesetzt ist und `summary` oder `description` enthält, werden die Highlights aus den abgerufenen Feldern generiert; andernfalls stammen sie aus den indizierten Metadaten.

---

## Projekte & Kategorien

### Projekt mit Kategorien, Nutzern und Versionen abrufen

Ruft die Stammdaten eines Projekts sowie beliebige Kombinationen von Kategorien, Nutzern und Versionen in einem Aufruf ab. Kategorienamen werden ohne das Prefix `[All Projects]` geliefert und können direkt in `create_issue` verwendet werden. `member_query` filtert Nutzer per Teilstring-Suche in Login-Name, Realname und E-Mail und liefert alle Treffer.

**Tool:** `get_project`

**Parameter:**
+ `project_id` – numerische Projekt-ID (mit `list_projects` ermitteln)
+ `include` – _(optional)_ Array aus `"categories"`, `"users"`, `"versions"` (beliebige Kombination)
+ `access_level` – _(optional)_ nur Nutzer ab dieser Zugriffsstufe (10=Betrachter, 25=Reporter, 40=Bearbeiter, 55=Entwickler, 70=Manager, 90=Administrator); impliziert `"users"`
+ `member_query` – _(optional)_ Teilstring für die Nutzersuche; impliziert `"users"`, liefert alle Treffer
+ `obsolete` – _(optional)_ veraltete Versionen einschließen; impliziert `"versions"`
+ `inherit` – _(optional)_ Versionen des Elternprojekts einschließen; impliziert `"versions"`

**Request:** _(Stammdaten + Kategorien + Nutzer + Versionen)_

```json
{
  "project_id": 3,
  "include": ["categories", "users", "versions"]
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "description": "Kundenportal",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "view_state": { "id": 10, "name": "public" },
  "categories": [
    { "id": 1, "name": "General" },
    { "id": 2, "name": "UI" },
    { "id": 3, "name": "Backend" }
  ],
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } },
    { "id": 7, "name": "jdoe", "real_name": "Jane Doe", "email": "jdoe@example.com", "access_level": { "id": 70, "name": "manager" } }
  ],
  "versions": [
    { "id": 42, "name": "1.2.0", "released": false, "obsolete": false, "timestamp": "2026-10-31T00:00:00+00:00" },
    { "id": 43, "name": "1.2.1", "released": false, "obsolete": false, "timestamp": "2026-10-31T00:00:00+00:00" }
  ]
}
```

**Request:** _(Mitgliedersuche)_

```json
{
  "project_id": 3,
  "member_query": "smith"
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } },
    { "id": 11, "name": "asmith", "real_name": "Alice Smith", "email": "asmith@example.com", "access_level": { "id": 40, "name": "updater" } }
  ]
}
```

> **Hinweis:** `get_project_categories`, `get_project_users`, `get_project_versions` und `find_project_member` sind zugunsten von `get_project` mit `include` bzw. `member_query` veraltet und werden in 2.0.0 entfernt.

---

### Projektkategorien auflisten

Gibt alle verfügbaren Kategorien eines MantisBT-Projekts zurück. Die zurückgegebenen Namen können direkt beim Erstellen von Issues verwendet werden.

**Tool:** `get_project`

**Parameter:**
+ `project_id` – numerische Projekt-ID
+ `include` – `["categories"]`

**Request:**

```json
{
  "project_id": 3,
  "include": ["categories"]
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "categories": [
    { "id": 1, "name": "General" },
    { "id": 2, "name": "UI" },
    { "id": 3, "name": "Backend" }
  ]
}
```

> **Hinweis:** Kategorienamen mit dem Prefix `[All Projects]` (aus dem globalen Projekt geerbt) werden in der Antwort automatisch ohne diesen Prefix zurückgegeben.

> **Veraltet:** `get_project_categories` wird in 2.0.0 entfernt – stattdessen `get_project` mit `include: ["categories"]` wie oben gezeigt verwenden.

---

### Projektmitglied suchen

Sucht Projektmitglieder nach Name, Realname oder E-Mail. Die Suche ist Groß-/Kleinschreibungsunabhängig und findet Teilstrings. Alle Treffer werden zurückgegeben – es gibt kein `limit`.

**Tool:** `get_project`

**Parameter:**
+ `project_id` – numerische Projekt-ID
+ `member_query` – Suchbegriff für `name`, `real_name` oder `email`

**Request:**

```json
{
  "project_id": 3,
  "member_query": "smith"
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } },
    { "id": 11, "name": "asmith", "real_name": "Alice Smith", "email": "asmith@example.com", "access_level": { "id": 40, "name": "updater" } }
  ]
}
```

> **Veraltet:** `find_project_member` wird in 2.0.0 entfernt – stattdessen `get_project` mit `member_query` wie oben gezeigt verwenden. Anders als `find_project_member` hat `get_project` kein `limit` und gibt alle Treffer zurück.

---

### Projektversion erstellen

Erstellt eine neue Version in einem MantisBT-Projekt. Ohne `timestamp` verwendet MantisBT das aktuelle Datum. Versionsnamen müssen innerhalb des Projekts eindeutig sein.

> **Berechtigung erforderlich:** `manage_project_threshold` (MantisBT-Standard: Manager).

**Tool:** `create_version`

**Parameter:**
+ `project_id` – numerische Projekt-ID
+ `name` – Versionsname, z. B. `"2.0.0"`
+ `description` – _(optional)_ Versionsbeschreibung
+ `released` – _(optional)_ Version als veröffentlicht markieren; Standard `false`
+ `obsolete` – _(optional)_ Version als veraltet markieren; Standard `false`
+ `timestamp` – _(optional)_ Versionsdatum als ISO-8601-String, z. B. `"2026-09-27"`

**Request:**

```json
{
  "project_id": 3,
  "name": "2.0.0",
  "description": "Major rewrite"
}
```

**Response:**

```json
{
  "id": 50,
  "name": "2.0.0",
  "description": "Major rewrite",
  "released": false,
  "obsolete": false,
  "timestamp": "2026-09-27T00:00:00+00:00"
}
```

---

### Projektversion aktualisieren

Aktualisiert eine bestehende Version eines MantisBT-Projekts. Es werden nur die übergebenen Felder geändert; mindestens ein Feld ist erforderlich. Das Umbenennen einer Version schreibt auch die Felder `version`, `target_version` und `fixed_in_version` aller referenzierenden Issues neu (einschließlich Unterprojekte mit geerbten Versionen).

> **Berechtigung erforderlich:** `manage_project_threshold` (MantisBT-Standard: Manager). Vom Elternprojekt geerbte Versionen können nur über die `project_id` des Elternprojekts geändert werden.

**Tool:** `update_version`

**Parameter:**
+ `project_id` – numerische Projekt-ID
+ `version_id` – numerische Versions-ID (mit `get_project` und `include: ["versions"]` ermittelbar)
+ `name` – _(optional)_ neuer Versionsname (muss im Projekt eindeutig sein)
+ `description` – _(optional)_ neue Versionsbeschreibung
+ `released` – _(optional)_ Veröffentlichungs-Flag
+ `obsolete` – _(optional)_ Veraltet-Flag
+ `timestamp` – _(optional)_ Versionsdatum als ISO-8601-String
+ `next_version` – _(optional, nur zusammen mit `released: true`)_ Name der Folgeversion, die als unveröffentlichter Platzhalter angelegt wird, z.B. `"1.2.1"`; wird unverändert übernommen – keine automatische Nummerierung

**Request:** _(Version als veraltet markieren)_

```json
{
  "project_id": 3,
  "version_id": 21,
  "obsolete": true
}
```

**Response:**

```json
{
  "id": 21,
  "name": "1.9.0",
  "released": true,
  "obsolete": true,
  "timestamp": "2025-06-01T00:00:00+00:00"
}
```

**Request:** _(Version freigeben und Folgeversion anlegen)_

```json
{
  "project_id": 3,
  "version_id": 42,
  "released": true,
  "timestamp": "2026-10-31",
  "next_version": "1.2.1"
}
```

**Response:**

```json
{
  "version": {
    "id": 42,
    "name": "1.2.0",
    "released": true,
    "obsolete": false,
    "timestamp": "2026-10-31T00:00:00+00:00"
  },
  "next_version": {
    "id": 43,
    "name": "1.2.1",
    "released": false,
    "obsolete": false,
    "timestamp": "2026-10-31T00:00:00+00:00"
  }
}
```

Das Setzen von `released=true` ändert das Versionsdatum nicht – `timestamp` mit dem Freigabedatum immer mitübergeben. Schlägt das Anlegen der Folgeversion fehl, bleibt der Update wirksam und der Fehler wird als `next_version_error` in der Antwort gemeldet.

---

### Version freigeben und nächsten Bugfix-Platzhalter erstellen (veraltet)

> **Veraltet:** stattdessen `update_version` mit `released: true`, `timestamp` und optional `next_version` verwenden – `release_version` wird in 2.0.0 entfernt. Das Ersatzrezept steht unter [Projektversion aktualisieren](#projektversion-aktualisieren).

Markiert eine Version als veröffentlicht (mit Datumsangabe) und erstellt im selben Aufruf optional eine Folgeversion als Platzhalter. Der Name der Folgeversion wird unverändert übernommen – keine automatische Nummerierung. Schlägt das Erstellen der Folgeversion fehl, bleibt die Freigabe wirksam und der Fehler wird in `next_version_error` gemeldet.

> **Berechtigung erforderlich:** `manage_project_threshold` (MantisBT-Standard: Manager). Vom Elternprojekt geerbte Versionen können nur über die `project_id` des Elternprojekts geändert werden.

**Tool:** `release_version`

**Parameter:**
+ `project_id` – numerische Projekt-ID
+ `version_id` – numerische Versions-ID der freizugebenden Version
+ `timestamp` – _(optional)_ Freigabedatum als ISO-8601-String; Standard: jetzt
+ `next_version` – _(optional)_ Name der Folgeversion, die als unveröffentlichter Platzhalter angelegt wird

**Request:**

```json
{
  "project_id": 3,
  "version_id": 42,
  "timestamp": "2026-09-27",
  "next_version": "1.2.1"
}
```

**Response:**

```json
{
  "released": {
    "id": 42,
    "name": "1.2.0",
    "released": true,
    "obsolete": false,
    "timestamp": "2026-09-27T00:00:00+00:00"
  },
  "next_version": {
    "id": 43,
    "name": "1.2.1",
    "released": false,
    "obsolete": false,
    "timestamp": "2026-09-27T00:00:00+00:00"
  }
}
```

> **Hinweis:** Das Setzen von `released=true` via `update_version` ändert das Versionsdatum nicht – `timestamp` mit dem Freigabedatum immer mitübergeben. Mit `next_version` lässt sich die Folgeversion im selben Aufruf anlegen.

---

### Projektversion löschen

Löscht eine Version dauerhaft aus einem MantisBT-Projekt. Diese Aktion ist nicht umkehrbar. MantisBT leert die Felder `version`, `target_version` und `fixed_in_version` aller Issues, die auf die gelöschte Version verweisen. Um eine Version aus dem Umlauf zu nehmen, ohne Issues zu verändern, stattdessen `update_version` mit `obsolete=true` verwenden.

> **Berechtigung erforderlich:** `manage_project_threshold` (MantisBT-Standard: Manager). Vom Elternprojekt geerbte Versionen können nur über die `project_id` des Elternprojekts gelöscht werden.

**Tool:** `delete_version`

**Parameter:**
+ `project_id` – numerische Projekt-ID
+ `version_id` – numerische Versions-ID

**Request:**

```json
{
  "project_id": 3,
  "version_id": 7
}
```

**Response:**

```
Version 7 deleted successfully.
```

---

### Projekt anlegen

Legt ein neues Projekt an. Das Tool ist standardmäßig aus: Es wird nur angeboten, wenn der Server mit `MANTIS_CREATE_PROJECT=true` läuft, und MantisBT muss dem Konto das Anlegen erlauben (`create_project_threshold`, Standard: Administrator). Siehe [Einem einzelnen Konto das Anlegen von Projekten erlauben](#einem-einzelnen-konto-das-anlegen-von-projekten-erlauben).

**Tool:** `create_project`

**Parameter:**
+ `name` – Projektname, unter allen Projekten eindeutig, höchstens 128 Zeichen
+ `description` – _(optional)_ Projektbeschreibung
+ `view_state` – _(optional)_ `"public"` oder `"private"`; Standard: `default_project_view_status` der Installation, normalerweise öffentlich
+ `status` – _(optional)_ `"development"` (Standard), `"release"`, `"stable"` oder `"obsolete"`
+ `enabled` – _(optional)_ `false` legt das Projekt deaktiviert an, Standard `true`
+ `inherit_global` – _(optional)_ ob die globalen Kategorien verfügbar sind, Standard `true`

**Request:**

```json
{
  "name": "Customer Portal",
  "description": "Self-service portal for customers",
  "view_state": "private"
}
```

**Response:**

```json
{
  "id": 27,
  "name": "Customer Portal",
  "description": "Self-service portal for customers",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "view_state": { "id": 50, "name": "private" },
  "access_level": { "id": 70, "label": "manager" },
  "inherit_global": true
}
```

> **Hinweis:** Projektnamen sind eindeutig, auch über Projekte hinweg, die man selbst nicht sieht. Fehlen im neuen Projekt die Manager-Rechte, etwa bei einem privaten, trägt MantisBT die anlegende Person dort als Mitglied ein. Löschen kann der MCP-Server Projekte nicht, das geht nur in der Weboberfläche von MantisBT.

#### Einem einzelnen Konto das Anlegen von Projekten erlauben

Standardmäßig dürfen nur Administratoren Projekte anlegen. Dafür muss weder `create_project_threshold` auf 70 sinken (das erlaubt es allen Managern) noch das Konto Administrator werden: Es genügt eine eigene Zugriffsstufe zwischen Manager und Administrator.

1. Die Stufe in `config/config_inc.php` von MantisBT ergänzen und für das Anlegen von Projekten verlangen. Sind die Zugriffsstufen dort schon angepasst, die vorhandene Liste erweitern:

```php
$g_access_levels_enum_string = '10:viewer,25:reporter,40:updater,55:developer,70:manager,75:project_creator,90:administrator';
$g_create_project_threshold = 75;
```

2. Der Stufe in `config/custom_strings_inc.php` einen Namen geben, sonst zeigt die Weboberfläche `@75@`:

```php
$s_access_levels_enum_string = '10:Betrachter,25:Reporter,40:Tester,55:Entwickler,70:Manager,75:Projektanleger,90:Administrator';
```

3. Im Konfigurationsbericht der MantisBT-Verwaltung (`adm_config_report.php`) vorhandene Einträge für `create_project_threshold` und `access_levels_enum_string` löschen: Werte in der Datenbank haben Vorrang vor der Datei. Alternativ beide Optionen dort statt in Schritt 1 setzen, jeweils für »Alle Benutzer« und »Alle Projekte«, und nur Einträge für einzelne Benutzer oder Projekte löschen. Der Name aus Schritt 2 gehört immer in die Datei.
4. In der Benutzerverwaltung dem Konto die globale Zugriffsstufe »Projektanleger« geben. Schwellenwerte bis einschließlich Manager erfüllt es weiterhin.
5. Das Tool im `env`-Block der MCP-Konfiguration einschalten und den Client neu starten:

```json
"env": {
  "MANTIS_CREATE_PROJECT": "true"
}
```

> **Hinweis:** `create_project_threshold` in der Datenbank nicht nur für den einzelnen Benutzer setzen. `get_config` zeigt dann zwar den neuen Wert, das Anlegen über die REST-API wurde aber trotzdem mit 403 abgelehnt (beobachtet mit MantisBT 2.30-dev). Schwellenwerte, die als Liste von Stufen konfiguriert sind, etwa `[70, 90]`, enthalten die 75 nicht; bei Bedarf dort ergänzen.

---

### Projekt umbenennen

Erfordert `manage_project_threshold` im Projekt. Lässt sich mit den Kategorie-Änderungen unten kombinieren.

**Tool:** `update_project`

**Parameter:**
+ `project_id` – numerische Projekt-ID (nicht `0`)
+ `name` – neuer Name, unter allen Projekten eindeutig

**Request:**

```json
{
  "project_id": 27,
  "name": "Customer Self-Service"
}
```

**Response:**

```json
{
  "project_id": 27,
  "name": "Customer Self-Service"
}
```

---

### Projektkategorien anlegen und ändern

Legt Kategorien an, benennt bestehende um oder deaktiviert sie und verknüpft Custom Fields mit dem Projekt – alles in einem Aufruf. Erfordert MantisBT 2.29 oder neuer und `manage_project_threshold`; zum Verknüpfen von Custom Fields wird außerdem `custom_field_link_threshold` benötigt. Für globale Kategorien (»Alle Projekte«) `project_id: 0` verwenden.

**Tool:** `update_project`

**Parameter:**
+ `project_id` – numerische Projekt-ID (`0` = Alle Projekte)
+ `add_categories` – _(optional)_ `[{ "name": "...", "handler": { "name": "jdoe" }, "enabled": true }]`
+ `update_categories` – _(optional)_ `[{ "id": 31, "name": "...", "handler": null, "enabled": false }]`; `handler: null` entfernt die Standard-Zuweisung
+ `link_fields` – _(optional)_ `[{ "id": 3, "sequence": 20 }]`; Custom-Field-IDs liefert `get_issue_schema`

**Anfrage:**

```json
{
  "project_id": 12,
  "add_categories": [{ "name": "Zahlungen", "handler": { "name": "jdoe" } }],
  "update_categories": [{ "id": 31, "name": "Altlasten", "enabled": false }],
  "link_fields": [{ "id": 3 }]
}
```

**Antwort:**

```json
{
  "project_id": 12,
  "categories_added": [
    { "id": 44, "name": "Zahlungen", "project": { "id": 12, "name": "Backend Services" }, "enabled": true, "handler": { "id": 7, "name": "jdoe" } }
  ],
  "categories_updated": [
    { "id": 31, "name": "Altlasten", "project": { "id": 12, "name": "Backend Services" }, "enabled": false }
  ],
  "fields_linked": [3]
}
```

> **Hinweis:** Jeder Eintrag wird einzeln gesendet. Scheitert einer (etwa ein doppelter Kategoriename), gehen die übrigen trotzdem durch, und die Antwort meldet `name_error`, `add_categories_error`, `update_categories_error` oder `link_fields_error`. Eine Kategorie lässt sich nur über das Projekt ändern, zu dem sie gehört.

---

### Kategorien löschen und Custom Fields lösen

Löscht Kategorien dauerhaft und löst Custom Fields von einem Projekt. Erfordert MantisBT 2.29 oder neuer und `manage_project_threshold`; für Custom Fields wird außerdem `custom_field_link_threshold` benötigt. Das Tool ist ausgeblendet, wenn der Server mit `MANTIS_DISABLE_DESTRUCTIVE=true` läuft.

**Tool:** `remove_project_items`

**Parameter:**
+ `project_id` – numerische Projekt-ID (`0` = Alle Projekte)
+ `delete_categories` – _(optional)_ Kategorie-IDs
+ `unlink_fields` – _(optional)_ Custom-Field-IDs

**Anfrage:**

```json
{
  "project_id": 12,
  "delete_categories": [31],
  "unlink_fields": [3]
}
```

**Antwort:**

```json
{
  "project_id": 12,
  "categories_deleted": [31],
  "fields_unlinked": [3]
}
```

> **Hinweis:** MantisBT lehnt das Löschen einer Kategorie ab, solange Issues sie verwenden; diese Issues vorher einer anderen Kategorie zuordnen. Wird ein Custom Field gelöst, sind seine Werte in den Issues des Projekts nicht mehr sichtbar, bleiben aber in der Datenbank erhalten.

---

## Metadaten

### Metadaten-Zusammenfassung abrufen

Gibt eine kompakte Übersicht aller gecachten Metadaten zurück: Gesamtzahl der Projekte und Tags sowie die Anzahl von Benutzern, Versionen und Kategorien je Projekt. Nützlich für einen schnellen Überblick, ohne große Arrays zu übertragen.

**Tool:** `get_metadata`

**Parameter:**
+ `detail` – _(optional)_ `"summary"` (Standard) für Zählwerte; `"full"` für den vollständigen rohen Cache
+ `refresh` – _(optional)_ `true`, um alle Metadaten vor der Antwort von MantisBT neu zu laden; Standard `false`

**Request:** _(Zusammenfassung, aus Cache)_

```json
{}
```

**Response:**

```json
{
  "projects": 24,
  "tags": 15,
  "byProject": {
    "3": { "name": "Webshop", "users": 8, "versions": 12, "categories": 4 },
    "5": { "name": "Backend API", "users": 5, "versions": 7, "categories": 3 }
  },
  "cached_at": "2026-03-27T09:00:00.000Z",
  "ttl_seconds": 82800
}
```

Mit `MANTIS_SEARCH_ENABLED=true` enthält die Antwort zusätzlich einen `search_index`-Block (auch bei `detail: "full"`). Er fehlt, wenn der Aufrufer über HTTP einen eigenen MantisBT-Schlüssel verwendet, weil der Suchindex je Serverinstanz gemeinsam genutzt wird:

```json
{
  "projects": 24,
  "tags": 15,
  "byProject": { "3": { "name": "Webshop", "users": 8, "versions": 12, "categories": 4 } },
  "cached_at": "2026-03-27T09:00:00.000Z",
  "ttl_seconds": 82800,
  "search_index": {
    "summary": "312/312 (100 %)",
    "indexed": 312,
    "total": 312,
    "percent": 100,
    "last_synced_at": "2026-03-27T08:55:00+01:00"
  }
}
```

> **Hinweis:** Für vollständige Listen `list_projects`, `get_project` (mit `include`) oder `list_tags` verwenden.

---

### Metadaten-Cache aktualisieren

Erzwingt einen Neu-Abruf aller Metadaten von MantisBT, bevor die Zusammenfassung zurückgegeben wird.

**Tool:** `get_metadata`

**Parameter:**
+ `refresh` – `true`

**Request:**

```json
{ "refresh": true }
```

**Response:** gleiche Struktur wie die Zusammenfassung oben, mit aktualisiertem `cached_at`.

> **Veraltet:** `sync_metadata` wird in 2.0.0 entfernt – stattdessen `get_metadata` mit `refresh: true` wie oben gezeigt verwenden.

---

### Vollständigen Metadaten-Cache abrufen

Gibt den vollständigen rohen Metadaten-Cache als minifiziertes JSON zurück. Die Cache-Struktur lautet `{ timestamp, projects, byProject: {"<id>": { users, versions, categories }}, tags }`.

**Tool:** `get_metadata`

**Parameter:**
+ `detail` – `"full"`

**Request:**

```json
{ "detail": "full" }
```

**Response:**

```json
{
  "timestamp": 1743066000000,
  "projects": [
    { "id": 3, "name": "Webshop", "status": { "id": 10, "name": "development" }, "enabled": true }
  ],
  "byProject": {
    "3": {
      "users": [
        { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com" }
      ],
      "versions": [
        { "id": 21, "name": "2.4.0", "released": false, "obsolete": false }
      ],
      "categories": [
        { "id": 1, "name": "General" },
        { "id": 2, "name": "UI" }
      ]
    }
  },
  "tags": [
    { "id": 1, "name": "regression" },
    { "id": 2, "name": "hotfix" }
  ]
}
```

> **Veraltet:** `get_metadata_full` wird in 2.0.0 entfernt – stattdessen `get_metadata` mit `detail: "full"` wie oben gezeigt verwenden.

---

## Version & Diagnose

### Versionen abrufen (MCP-Server und MantisBT)

Gibt die Version dieses mantisbt-mcp-servers und der verbundenen MantisBT-Installation in einer Antwort zurück. Mit `check_latest: true` (Standard) wird die MantisBT-Version mit dem neuesten Release auf GitHub verglichen (ausgehende HTTPS-Verbindung, max. 5 s). Ist MantisBT nicht erreichbar, enthält `mantis` ein `error`-Feld; die MCP-Server-Version wird trotzdem zurückgegeben.

**Tool:** `get_version`

**Parameter:**
+ `check_latest` – _(optional)_ MantisBT gegen das neueste GitHub-Release vergleichen; Standard `true`

**Request:**

```json
{}
```

**Response:**

```json
{
  "mcp_server": { "version": "1.19.0", "commit": "9ebef4c", "built_at": "2026-11-09T12:00:00.000Z" },
  "mantis": {
    "installed_version": "2.27.0",
    "latest_version": "2.27.1",
    "status": "update-available"
  }
}
```

Mögliche Werte für `status`: `up-to-date`, `update-available`, `newer-than-release`, `unknown`. Mit `check_latest: false` den GitHub-Vergleich überspringen.

`mcp_server` beschreibt den laufenden Build, nicht die aktuelle `package.json`: `version` ist die Version, aus der gebaut wurde, `commit` der kurze Commit-Hash (mit `-dirty`, wenn es nicht committete Änderungen gab), `built_at` der Build-Zeitpunkt. Nur ein veröffentlichter Release meldet eine reine Versionsnummer; ein lokaler Build, `npm run dev` oder Code direkt aus `src/` meldet z. B. `1.19.0-dev`. Ohne Git fehlt `commit`; Code direkt aus `src/` hat weder `commit` noch `built_at`.

> **Veraltet:** `get_mcp_version` und `get_mantis_version` werden in 2.0.0 entfernt – stattdessen `get_version` wie oben gezeigt verwenden.

---

### Aktuellen Benutzer abrufen

Gibt das Profil des Benutzers zurück, der dem konfigurierten API-Key zugeordnet ist. Nützlich, um die Verbindung zu prüfen und das verwendete Konto zu bestätigen. Das Feld `language` gibt die MantisBT-Sprache des Benutzers an – als Hinweis, in welcher Sprache Issue-Texte und Notizen verfasst werden sollten und welche Sprache die lokalisierten Enum-Bezeichnungen haben.

**Tool:** `get_current_user`

**Parameter:** _(keine)_

**Request:**

```json
{}
```

**Response:**

```json
{
  "id": 4,
  "name": "jsmith",
  "real_name": "John Smith",
  "email": "jsmith@example.com",
  "language": "german",
  "access_level": { "id": 55, "name": "developer" }
}
```

> **Veraltet:** `list_languages` wird in 2.0.0 entfernt – stattdessen `get_current_user` (Feld `language`) wie oben gezeigt verwenden.

---

## Ressourcen

MCP-Ressourcen sind URI-adressierbare, schreibgeschützte Daten. Clients, die Ressourcen unterstützen, können sie direkt per URI abrufen – kein Tool-Aufruf nötig. Hinweis: Ressourcen werden von MCP-Clients weniger breit unterstützt als Tools; bitte die Dokumentation des jeweiligen Clients prüfen.

> **Hinweis:** Ressourcen sind schreibgeschützt. Schreiboperationen sind über das Ressourcen-Primitiv nicht möglich – für Änderungen das entsprechende Tool verwenden (`create_issue`, `update_issue` usw.).

### Eigenes Benutzerprofil lesen

Gibt das Profil des authentifizierten API-Benutzers zurück.

**Ressource-URI:** `mantis://me`

**Abrufverhalten:** Immer live – ruft bei jedem Zugriff `GET /users/me` auf.

**Response:**

```json
{
  "id": 4,
  "name": "jsmith",
  "real_name": "John Smith",
  "email": "jsmith@example.com",
  "access_level": { "id": 55, "name": "developer" }
}
```

> **Tipp:** Das Tool `get_current_user` liefert dieselben Daten für Clients ohne Ressourcen-Unterstützung.

---

### Alle Projekte lesen

Gibt alle MantisBT-Projekte zurück, auf die der konfigurierte API-Key Zugriff hat.

**Ressource-URI:** `mantis://projects`

**Abrufverhalten:** Wird aus dem MetadataCache bedient (Standard-TTL 24 h). Fällt auf einen Live-API-Aufruf zurück, wenn der Cache leer ist. `get_metadata` mit `refresh: true` aufrufen, um eine Aktualisierung zu erzwingen.

**Response:**

```json
[
  { "id": 3, "name": "Webshop", "status": { "id": 10, "name": "development" }, "enabled": true },
  { "id": 5, "name": "Backend API", "status": { "id": 10, "name": "development" }, "enabled": true }
]
```

> **Tipp:** Das Tool `list_projects` liefert dieselben Daten für Clients ohne Ressourcen-Unterstützung.

---

### Einzelnes Projekt mit allen Details lesen

Gibt eine kombinierte Ansicht eines einzelnen Projekts zurück: Projektfelder sowie alle Mitglieder, Versionen und Kategorien in einem Aufruf. Cache-first (MetadataCache); bei leerem Cache werden drei parallele API-Aufrufe durchgeführt. Clients mit Resource-List-Unterstützung können alle verfügbaren Projekt-URIs aufzählen.

**Ressource-URI:** `mantis://projects/{id}` (`{id}` durch die numerische Projekt-ID ersetzen)

**Abrufverhalten:** Cache-first (MetadataCache, Standard-TTL 24 h). Fällt auf Live-API-Aufrufe zurück, wenn der Cache leer ist.

**Beispiel-URI:** `mantis://projects/42`

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } }
  ],
  "versions": [
    { "id": 21, "name": "2.4.0", "released": false, "obsolete": false }
  ],
  "categories": [
    { "id": 1, "name": "General" },
    { "id": 2, "name": "UI" }
  ]
}
```

> **Tipp:** `mantis://projects` für eine kompakte Liste aller Projekte verwenden, anschließend Detaildaten einzelner Projekte über `mantis://projects/{id}` abrufen.

---

### Issue-Enum-Werte lesen

Gibt gültige ID/Name-Paare für alle Issue-Enum-Felder zurück (Severity, Priority, Status, Resolution, Reproducibility). Bei `create_issue` werden sowohl kanonische englische Namen als auch lokalisierte `name`/`label`-Werte akzeptiert – diese Ressource hilft, alle verfügbaren Werte zu ermitteln.

**Ressource-URI:** `mantis://enums`

**Abrufverhalten:** Immer live – ruft bei jedem Zugriff den MantisBT-Config-Endpoint auf.

**Response:**

```json
{
  "priority": [
    { "id": 10, "name": "none" },
    { "id": 20, "name": "low" },
    { "id": 30, "name": "normal" },
    { "id": 40, "name": "high" },
    { "id": 50, "name": "urgent" },
    { "id": 60, "name": "immediate" }
  ],
  "severity": [
    { "id": 10, "name": "feature" },
    { "id": 20, "name": "trivial" },
    { "id": 50, "name": "major" },
    { "id": 60, "name": "crash" }
  ],
  "status": [
    { "id": 10, "name": "new" },
    { "id": 50, "name": "assigned" },
    { "id": 80, "name": "resolved" },
    { "id": 90, "name": "closed" }
  ],
  "resolution": [
    { "id": 10, "name": "open" },
    { "id": 20, "name": "fixed" },
    { "id": 60, "name": "duplicate" }
  ],
  "reproducibility": [
    { "id": 10, "name": "always" },
    { "id": 30, "name": "sometimes" },
    { "id": 70, "name": "have not tried" }
  ]
}
```

> **Tipp:** Das Tool `get_issue_schema` liefert Enum-Werte für Clients ohne Ressourcen-Unterstützung (und gibt zusätzlich die gültigen `select`-Felder zurück).

---

## Prompts

MCP-Prompt-Templates starten eine geführte Unterhaltung – der Client sendet die Prompt-Argumente und der Server liefert eine vorgefertigte Nachricht, die den LLM anweist, die passenden Tools aufzurufen. Beispiele in natürlicher Sprache sind in [examples.de.md](examples.de.md) zu finden.

### Bug-Report erstellen

Sammelt strukturierte Bug-Daten und ruft `create_issue` auf.

**Prompt:** `create-bug-report`

**Pflichtargumente:**
+ `project_id` – numerische Projekt-ID
+ `category` – Kategoriename
+ `summary` – Issue-Titel
+ `description` – detaillierte Fehlerbeschreibung

**Optionale Argumente:**
+ `steps_to_reproduce` – Schritte zur Reproduktion
+ `expected` – erwartetes Verhalten
+ `actual` – tatsächliches (beobachtetes) Verhalten
+ `environment` – Umgebungsangaben (Betriebssystem, Browser, Version usw.)

**Ablauf:** Der Prompt liefert eine Nachricht, die den LLM anweist, zunächst `get_issue_schema` aufzurufen (um gültige Schweregrad- und Prioritätswerte zu ermitteln) und anschließend `create_issue` mit den übergebenen Daten auszuführen.

**Beispielaufruf:**

```json
{
  "project_id": 3,
  "category": "UI",
  "summary": "Login-Button reagiert auf Mobile Safari nicht",
  "description": "Ein Tipp auf den Login-Button auf einem iPhone 14 / Safari 17 bewirkt nichts.",
  "steps_to_reproduce": "1. Login-Seite auf iPhone 14 öffnen\n2. Auf 'Anmelden' tippen\n3. Nichts passiert",
  "expected": "Benutzer wird angemeldet und zum Dashboard weitergeleitet",
  "actual": "Die Seite bleibt auf dem Login-Formular, keine Fehlermeldung",
  "environment": "iPhone 14, iOS 17, Safari 17"
}
```

---

### Feature-Request erstellen

Sammelt Feature-Details und ruft `create_issue` auf.

**Prompt:** `create-feature-request`

**Pflichtargumente:**
+ `project_id` – numerische Projekt-ID
+ `category` – Kategoriename
+ `summary` – Feature-Titel
+ `description` – detaillierte Beschreibung des Features

**Optionale Argumente:**
+ `use_case` – konkreter Anwendungsfall oder Motivation für das Feature

**Ablauf:** Der Prompt liefert eine Nachricht, die den LLM anweist, `create_issue` mit dem Schweregrad `feature` aufzurufen.

**Beispielaufruf:**

```json
{
  "project_id": 5,
  "category": "UX",
  "summary": "Dunkelmodus für Benutzereinstellungen",
  "description": "Einen Dunkelmodus-Schalter auf der Seite mit den Benutzereinstellungen hinzufügen.",
  "use_case": "Benutzer, die in schlecht beleuchteten Umgebungen arbeiten, berichten über Augenbelastung durch die aktuelle helle Benutzeroberfläche."
}
```

---

### Issue zusammenfassen

Ruft ein einzelnes Issue ab und liefert eine prägnante Zusammenfassung.

**Prompt:** `summarize-issue`

**Pflichtargumente:**
+ `issue_id` – numerische Issue-ID

**Ablauf:** Der Prompt liefert eine Nachricht, die den LLM anweist, `get_issue` aufzurufen und das Ergebnis zusammenzufassen – inklusive Status, Priorität, aktueller Notizen und empfohlener nächster Schritte.

**Beispielaufruf:**

```json
{
  "issue_id": 1042
}
```

---

### Projekt-Status-Report

Listet alle Issues eines Projekts auf und erstellt einen Status-Report nach Schweregrad.

**Prompt:** `project-status`

**Pflichtargumente:**
+ `project_id` – numerische Projekt-ID

**Ablauf:** Der Prompt liefert eine Nachricht, die den LLM anweist, `list_issues` für das Projekt aufzurufen und einen strukturierten Report zu erstellen: Anzahl offener Issues, Aufschlüsselung nach Schweregrad, Aufschlüsselung nach Bearbeiter und eine Liste der kritischsten oder am längsten offenen Einträge.

**Beispielaufruf:**

```json
{
  "project_id": 3
}
```

---

## Destruktive Operationen

> Um alle destruktiven Tools auf einmal auszublenden – etwa für eine Sitzung, die nie etwas löschen soll –, `MANTIS_DISABLE_DESTRUCTIVE=true` setzen; siehe [Nur bestimmte Tool-Gruppen anbieten](#nur-bestimmte-tool-gruppen-anbieten).

### Issue löschen

Löscht ein MantisBT-Issue dauerhaft. Diese Aktion kann nicht rückgängig gemacht werden.

**Tool:** `delete_issue`

**Parameter:**
+ `issue_id` – numerische Issue-ID

> **Veraltet:** `id` ist der frühere Name von `issue_id` – er funktioniert weiter, wird aber in 2.0.0 entfernt. Ohne Issue-ID schlägt der Aufruf mit `Pass "issue_id" (the numeric issue ID).` fehl.

**Request:**

```json
{
  "issue_id": 42
}
```

**Response:**

```
"Issue #42 deleted successfully."
```

> **Warnung:** Diese Aktion ist dauerhaft und kann nicht rückgängig gemacht werden.

---
