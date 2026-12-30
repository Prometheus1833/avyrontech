# AVY-WIN-OPS · Avyron Agency

Pachetul este destinat administratorului laptopului. `OperationsNode.ps1` și `AGENTS.md` se folosesc din același director. Codul este versionat în GitHub. Lista reală a clienților și proiectelor se păstrează exclusiv în configurația privată a operatorului.

## Configurare pe stație

1. În PowerShell 5.1 sau 7, rulează `Get-Disk | Select-Object Number,BusType,Size,IsBoot,IsSystem`. Confirmă HDD-ul USB după capacitate și identificator, apoi litera volumului NTFS. Scriptul refuză discul de sistem, volumele read-only, alte tipuri de bus și volumele cu mai puțin de 512 MiB disponibili. Nu formata sau repartitiona discul.
2. Rulează `.\OperationsNode.ps1 -Mode Inspect -DriveLetter X` cu litera reală. Inspect citește versiunea Windows, discul, spațiul, ultimul hotfix și GUID-ul planului de alimentare. Salvează local identificatorul discului și GUID-ul original. Pe Windows 10 22H2 verifică ediția, acoperirea ESU comercială și instalarea actualizării cumulative curente înainte de utilizarea datelor și conturilor de client. [Microsoft ESU](https://learn.microsoft.com/en-us/windows/whats-new/extended-security-updates)
3. Pregătește parametrii pentru acea unitate, folosind numai listele aprobate. În exemplu, variabilele sunt completate local.

```powershell
$node = @{
    DriveLetter = 'X'
    ExpectedDiskId = $confirmedDiskId
    Clients = $approvedClients
    Projects = $ownedProjects
}
.\OperationsNode.ps1 @node -Mode PrepareWorkspace -WhatIf
.\OperationsNode.ps1 @node -Mode PrepareWorkspace
.\OperationsNode.ps1 @node -Mode VerifyWorkspace
```

Folderul nou `X:\Avyron Agency` primește o politică de acces pentru contul creator și SYSTEM. Rulează din contul proprietarului. Rădăcina cuprinde Avyron, Clienti și Avyron Projects. Fiecare entitate primește aceleași categorii de resurse și de backup. Regulile `AGENTS.md` se copiază la rădăcină. O cale existentă blochează crearea. VerifyWorkspace verifică în citire directoarele așteptate, regulile și ACL-ul rădăcinii. După o întrerupere, inspectează rezultatul parțial înainte de orice reluare. Înainte de acces multi-utilizator verifică ACL-urile descendente și protecția împotriva înlocuirii concurente a căilor. Acest script este pentru operare locală asistată de administrator.

## Alimentare, conexiune și revenire

- `.\OperationsNode.ps1 @node -Mode PreparePower -WhatIf` arată acțiunea. După verificarea GUID-ului original, rulează aceeași comandă fără `-WhatIf` o singură dată. Scriptul clonează planul activ, stinge ecranul după 5 minute și setează temporizatoarele de suspendare și hibernare AC la zero. Testează cu capacul deschis, apoi verifică revenirea după restart și reconectarea USB.
- Pentru revenire rulează `.\OperationsNode.ps1 -Mode RestorePower -DriveLetter X -OriginalPowerScheme '<GUID_ORIGINAL>'`. Revenirea funcționează și după deconectarea HDD-ului. Păstrează dosarele, documentele și schema clonată pentru inspecție.
- Pe gazda autentificată, administratorul confirmă accesul în Settings → Connections → Control this PC, dacă opțiunea este disponibilă. Pe Mac folosește Control other devices. Deschide proiectul pe gazda Windows și execută o probă de citire a stării din VerifyWorkspace. Înregistrează asocierea numai după confirmarea numelui gazdei, rădăcinii și a rezultatului. [Conexiuni Remote](https://learn.chatgpt.com/docs/remote-connections)
- Pentru oprire, blochează preluările în Bridge și revocă identitatea dispozitivului. Gestionarea conexiunilor Remote se face separat în aplicație. Scriptul nu ascultă pe porturi, nu instalează servicii și nu modifică autentificarea.

## Backup și restaurare

Cloudflare rămâne sursa operațională. `ImportBackup` primește o copie CMS deja criptată și un SHA-256 independent de la expeditorul autorizat. Selectează `-Area Avyron` sau `-Area Clienti` / `-Area 'Avyron Projects'` cu `-Account` corespunzător. Pentru baza agenției se folosește comanda următoare într-o sesiune cu parametrii validați.

```powershell
.\OperationsNode.ps1 @node -Mode ImportBackup -Area Avyron -BackupKind 'Baza de date' -EncryptedSource $verifiedCmsPath -ExpectedSha256 $senderHash
```

Importul verifică semnătura de format din antet, spațiul disponibil, checksum-ul sursei și al copiei, apoi emite un fișier JSON de proveniență. Reluarea aceluiași transfer verifică rezultatul existent. O întrerupere poate lăsa un fișier .pending pentru inspecție. Expeditorul validează destinatarul și criptarea. Cheia de recuperare se păstrează separat de HDD. Marchează restaurarea printr-o dovadă separată în Backup/Verificari numai după decriptare și validarea conținutului într-un laborator. Exportul D1 și sincronizarea continuă cer acces la destinația reală și un canal autorizat.

## Teste

`pwsh -NoProfile -File integrations/agent-mesh/windows/OperationsNode.Tests.ps1` folosește un volum temporar și comenzi Windows simulate. Testează rădăcina, numele nesigure, reparse, checksum, respingerea unui fișier fals, duplicarea și recuperarea unui mesaj CMS de test, WhatIf, valorile AC și revenirea. Acceptarea finală cere un test pe Windows fizic al ACL-urilor, USB, economisirii energiei, actualizărilor și accesului Remote.
