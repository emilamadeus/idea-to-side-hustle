/*
  Help lines: one short sentence per build step, shown under the scene (bottom left).
  They say what the picture can't: the concept, the benefit or the problem.
  null = no line on that step. Keep them short and concrete; never restate the picture.
*/
export const HELP = {
  interview: [
    'Uten spørsmål fyller agenten hullene med gjetninger.',
    'Ett spørsmål om gangen: svarene blir kravene.',
    'Det beste spørsmålet er det du ikke hadde tenkt på.',
  ],
  eyes: [
    'Uten skjermbilde gjetter den hvordan siden ser ut.',
    'Se, sammenlign, rett. Den ser også feil den lagde selv.',
  ],
  diff: [
    'Oppsummeringen er det agenten tror den gjorde.',
    'Diffen er det den faktisk gjorde.',
    'Se etter slettede tester og filer du ikke ba om.',
  ],
  'md-files': [
    'Det som lyser, er det Claude leser. Det koster tokens.',
    '0 filer: uten kart leter den gjennom hele koden.',
    '1 fil: den virker, men alt leses hver gang.',
    'Flere filer: den går rett til det oppgaven trenger.',
    'Ny session husker ingenting. Filene er hukommelsen.',
    'Utdatert STATUS sender sessionen tilbake til ferdig arbeid.',
    'Derfor er oppdatering av filene en del av oppgaven.',
  ],
  spec: [
    'En HTML-spec som AI-en oppdaterer selv mens den jobber.',
    'Hver oppgave sier hvorfor den er blokkert, og hva den venter på.',
    'Et skjult lag med regler som bare agentene leser.',
    'Status til andre er ett klikk unna.',
    'Hver oppgave har sin egen kopi-knapp.',
    'Og en ferdig prompt for akkurat den oppgaven.',
    'Denne presentasjonen har sin egen.',
  ],
  'full-scope': [
    'Ett krav om gangen: hver løsning bygger på den forrige.',
    'Nye krav festes på det som allerede står.',
    'AI-en bygger videre på det som står, også når det ikke passer.',
    'Til slutt kaller den et rot for ferdig.',
    'Alle krav i én prompt: kjernen designes for hele omfanget.',
    'Samme krav, én ren konstruksjon, og færre tokens.',
    'Endres omfanget sent, er det kjernen som sprekker.',
  ],
  planning: [
    'Én og én: hver ny oppgave river opp noe som er bygget.',
    'Du beskriver hva som må fungere. AI-en spør og planlegger.',
    'Så bygges alt i riktig rekkefølge, én gang.',
  ],
  goal: [
    'Du dikterer hver tekniske beslutning.',
    'AI-en gjør som du sier, også når veien er dårlig.',
    'Beskriv målet, så finner AI-en veier du ikke kjente.',
  ],
  'visual-ref': [
    'Selv en god beskrivelse tar ikke med bildet i hodet ditt.',
    'Alle krav er krysset av, men det er ikke det du så for deg.',
    'Med et bilde treffer den nesten det du så for deg.',
  ],
  commits: [
    'Hvert ferdige steg blir et lagringspunkt.',
    'En feil sving ødelegger det som virket.',
    'Ett steg tilbake, i stedet for å rydde opp.',
  ],
  'game-ref': [
    'Ekte referanser: hele huset, og detaljene hver for seg.',
    'Resultatet i spillet ligger tett på referansen.',
  ],
  show: [
    'Ord blir tolket. Den fikser noe, bare ikke det du mente.',
    'Sirkelen viser nøyaktig hvilken knapp du mener.',
    'En ny session gjør skjermbildet om til prompts.',
  ],
  sessions: [
    'Én session gjør alt i rekkefølge. Køen vokser.',
    'Én session per oppgave. Master-sessionen vet hvem som venter.',
    'Du svarer der det trengs. Resten jobber parallelt.',
  ],
  'global-md': [
    'En ny session kjenner verken deg eller prosjektene dine.',
    'Én fil med det som gjelder deg, uansett prosjekt.',
    'Hver ny session leser den først, i alle prosjekter.',
  ],
  helpers: [
    'Leaden har hele konteksten. Det har ikke en hjelper.',
    'Hjelpere passer til research: kort oppdrag, raskt svar.',
  ],
  watchdog: [
    'Sjekk hvert 10. minutt holder sessionene i gang over natta.',
    'Låst: to sessions venter på hverandre.',
    'Inaktiv: en session har stoppet uten å si fra.',
    'RAM-lås: testene venter, ferdige sessions holder minnet.',
    'Auto-compact ved 400k i stedet for en ny session.',
    'Hjelperen er ferdig, men har ikke meldt fra.',
    'Ingen jobb står stille mer enn ti minutter.',
  ],
  remote: [
    'Uten varsel står jobben stille til du tilfeldigvis sjekker.',
    'Med varsel tar en beslutning sekunder, uansett hvor du er.',
    'Cloud sessions jobber videre når maskinen er av.',
    'Fjernstyring virker begge veier. Nå er det salen som klikker.',
  ],
  'always-working': [
    'Bivirkningen av sessions som alltid sier fra.',
    null, null, null, null,
    'Bestem selv når du svarer.',
  ],
  'self-check': [
    'Hvert «ferdig» som ikke er ferdig, stopper deg.',
    'Avbrudd etter avbrudd, og kunden venter.',
    'Den finner feilene selv. Du avbrytes én gang.',
  ],
  ship: [
    'AI-en tar det kjedelige. Du bestemmer når det er nok.',
    'AI-en setter opp tjenestene for deg. Gratis å starte.',
    'Det eneste du betaler for er domenet.',
  ],
  heal: [
    'Vis feilen. En ring er tydeligere enn en setning.',
    'Alle forsøkene, og de fem som traff.',
  ],
  fails: [
    'Lange sessions fikser gjerne symptomet, ikke feilen.',
    '«Fikset!» uten at den har sjekket.',
    'Hver ny fiks gjør sessionen lengre og konteksten tyngre.',
    'Fiksene skaper nye feil andre steder.',
    'Ny session, spør om årsaken: én linje, fiksene kan fjernes.',
  ],
  effort: [
    'Medium: rask, stødig, ferdig.',
    'Mer effort tviler på det som var bra. Og koster mer.',
  ],
  gateway: [
    'AI-en følger gateway-teamets builds for deg.',
    'AI-en leser hver build og sier hva som kan bygges nå.',
    'Ingenting relevant? Da slipper du å lese den.',
    'Changelogene kan bli liggende. Tavla er oppdatert.',
    'Svar på hva som finnes, uten å spørre teamet.',
  ],
  'know-a-guy': [
    'Jobben lærer deg én del av kartet.',
    'Hvert sideprosjekt viser deg noe som finnes.',
    'Da blir du den folk spør. Om nesten alt.',
  ],
  projects: [
    'Plantegning til 3D-hjem, rett i nettleseren.',
    'En vanlig webapp med innlogging og deling.',
    'Ekte smarthjem-enheter styrt fra 3D-modellen.',
  ],
  'side-quest': [
    'Spillet trenger noe som ikke finnes.',
    'Så det bygges, og spillet venter.',
    'Det nye prosjektet trenger også noe.',
    'Sideprosjektet fikk sitt eget sideprosjekt.',
    'Hvert sideprosjekt blir større enn behovet.',
    'Sideprosjektet ble et produkt.',
    'Det opprinnelige prosjektet står på 80 %.',
    'Oppmerksomheten deles på alt.',
    null,
  ],
  'asset-loop': [
    'Claude skriver bestillinger i en delt fil.',
    'ChatGPT lager det som står, og legger det der Claude sa.',
    'Ingen kopiering mellom vinduer: fila er grensesnittet.',
    'AI-en laget butikksiden også. Pakken selger.',
  ],
  prototypes: [
    'Lettere å velge utseende nå enn å endre det når alt er bygd.',
    'Du ser forskjellen i stedet for å diskutere den.',
    'Stem nå: den som vinner, blir ekte.',
    'De tre andre var billige å lage, og like billige å kaste.',
  ],
  'html-deck': [
    'Et vanlig lysbilde kan vise bilder av ting.',
    'En nettside kan styre alt, også telefonene deres.',
    'Alt er tekst: AI-en skriver alt. Men alt må bygges selv.',
    'Hele foredraget, og alle dere som var med.',
  ],
  awards: [
    'Prisene kommer fra det dere gjorde på telefonen i dag.',
    'Vinnerne får beskjed på telefonen.',
  ],
  takeaways: [null],
  closing: ['Det dere gjorde i dag, i tall.', 'Send fra telefonen, eller rekk opp hånda.'],
  finish: [
    'Femten prosjekter. Ett kom i mål.',
    'Hver bit er en bestilling fra dere.',
  ],
  arena: [
    'Telefonen er kontrollen. TV-en viser hele banen.',
    'Tre liv hver. Ringen krymper, så runden får en slutt.',
  ],
  price: [
    'Spør markedet før du setter prisen. Her er dere markedet.',
    'Medianen av svarene deres blir prisen i butikken.',
  ],
  validate: [
    'Start med én konkret idé du kan forklare på ett ark.',
    'Fire spørsmål før du bruker en time på å bygge.',
    'Uten en konkret kunde finnes det ingen idé.',
    'Betaler de allerede for noe lignende, er det et godt tegn.',
    'Mange tilbydere er greit. Se etter det ingen gjør.',
    'Kan du levere, og lønner det seg hele året?',
    'AI gjør hele verdikjeden billig. Derfor blir det trangt.',
  ],
  skills: [
    'Samme lange prompt, nytt resultat hver gang.',
    'Claude skriver oppskriften én gang.',
    'Én linje. Samme stil, rett i riktig mappe.',
    'ChatGPT leser bestillingen fra fila selv.',
  ],
  'go-live': [
    'Ekte kunder slår en ferdig plan.',
    'Prisen, designet og feilene kom fra dere.',
    'Live. Ta frem telefonen.',
    'Bestillingene deres, mens vi ser på.',
    'Bilen kjører. Følg med på telefonen.',
    'Fra idé til inntekt.',
  ],
  launch: [
    'Ferdig er ikke solgt. Butikksiden må lages.',
    'Teksten skrives fra det som faktisk er i pakken.',
    'Bildene selger pakken før noen har åpnet den.',
    'Prisen settes etter hva lignende pakker koster.',
    'Publisert, og den selger.',
  ],
  'ready-to-build': [
    'Alt fra Idé og Plan, samlet på ett ark.',
    'Godkjent plan: AI-en bygger i riktig rekkefølge.',
  ],
  opening: [
    'Det startet med et ønske om å få ett prosjekt i mål.',
    '15 prosjekter senere er 1 av dem i mål, og 14 nær målstreken.',
  ],
};
