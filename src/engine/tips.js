/*
  The talk's tips, one card each: what the audience takes home ("Grepene", ved.atladeus.com/grepene).
  One file for the deck and the phones: 47 takeaways draws its titles from here, and the phones' page
  (ved/public/js/tips.js, copied by npm run ved:sync) shows the cards.

    id      unique key
    slide   the sheet that teaches it (its picture in the zoom-out, and the copy of the talk opens on it)
    stage   where it sits in the talk
    tip     the title, word for word as on 47 takeaways
    when    one line: when to reach for it
    prompt  what to write, ready to copy, in English (the language people prompt in); [brackets] are
            what you fill in (null: nothing to write). The rest of the card is Norwegian.
    how     one line on how, when there is nothing to copy, or what to know besides the prompt
*/
export const TIPS = [
  { id: 'validate', slide: 'validate', stage: 'Idé', tip: 'Sjekk ideen før du starter',
    when: 'Før du bruker en eneste kveld på å bygge.',
    prompt: 'Idea: [your idea]. Who would buy it, would they pay, who does this today, and can I deliver it?',
    how: 'Det som kommer tilbake gult, er der du starter smått.' },

  { id: 'spec', slide: 'spec', stage: 'Plan', tip: 'La agenten føre en levende spec',
    when: 'Når jobben går over flere dager eller flere sessions.',
    prompt: 'Keep a spec in docs/spec.html: every task with an id ([PROJECT]-1, -2 …), its status, what it is waiting for and why. Update it whenever something changes.',
    how: 'Gi hver oppgave en prompt-knapp med full id og sti: «Check the status of VED-V3 in ~/dev/ved/docs/spec.html and continue from there.»' },
  { id: 'full-scope', slide: 'full-scope', stage: 'Plan', tip: 'Beskriv hele omfanget før du starter',
    when: 'Når kravene henger sammen og ett kan velte et annet.',
    prompt: 'This is everything it has to do: [list]. Plan the whole solution before you build anything.',
    how: 'Kravene som kommer etterpå, blir lappet på. Kravene du gir først, blir bygget inn.' },
  { id: 'interview', slide: 'interview', stage: 'Plan', tip: 'La agenten intervjue deg først',
    when: 'Når du vet hva du vil, men ikke har alle kravene.',
    prompt: 'I want to build [what you want to build]. Interview me first, one question at a time.',
    how: null },
  { id: 'planning', slide: 'planning', stage: 'Plan', tip: 'La agenten legge planen',
    when: 'Når du har en bunke oppgaver som må bygges i riktig rekkefølge.',
    prompt: 'Planning only, don\'t build anything yet. This has to work: [list]. Work out the order yourself, and only ask me about things I have to decide.',
    how: 'Kjør i auto mode og skriv at det bare er planlegging.' },
  { id: 'md-files', slide: 'md-files', stage: 'Plan', tip: 'Del opp instruksjonsfilene',
    when: 'Når CLAUDE.md har blitt lang, eller nye sessions starter fra null.',
    prompt: 'Turn CLAUDE.md into a short index and move the rest into separate files in docs/. Update STATUS when you finish a task.',
    how: 'En fil som er utdatert, villeder mer enn en som mangler.' },

  { id: 'prototypes', slide: 'prototypes', stage: 'Bygg', tip: 'Se flere forslag før du velger retning',
    when: 'Når du ikke vet hvordan det skal se ut eller fungere.',
    prompt: 'Make four proposals for [what you are building]. Real ones I can click through.',
    how: 'Velg ett. Kast resten.' },
  { id: 'visual-ref', slide: 'visual-ref', stage: 'Bygg', tip: 'Lag et referansebilde før du bygger',
    when: 'Når utseendet betyr noe.',
    prompt: 'Build [the page]. Use the image as a reference.',
    how: 'Lag bildet i ChatGPT først, og legg det ved.' },
  { id: 'goal', slide: 'goal', stage: 'Bygg', tip: 'Beskriv målet, ikke veien',
    when: 'Når du merker at du dikterer løsningen steg for steg.',
    prompt: '[What the user should experience]. Find the best way to make that happen.',
    how: 'Eksempel: «Customers should get a text message the day before their firewood arrives.»' },
  { id: 'commits', slide: 'commits', stage: 'Bygg', tip: 'Commit etter hvert steg',
    when: 'Alltid.',
    prompt: 'Commit after every finished step.',
    how: 'Ble det feil? «Go back one step.»' },

  { id: 'self-check', slide: 'self-check', stage: 'Kvalitet', tip: 'La agenten sjekke sitt eget arbeid',
    when: 'Før hver «Ferdig!».',
    prompt: 'Check it yourself on mobile and run the tests before you say you\'re done.',
    how: null },
  { id: 'eyes', slide: 'eyes', stage: 'Kvalitet', tip: 'Gi agenten øyne',
    when: 'Når det må se riktig ut, ikke bare virke.',
    prompt: 'Take a screenshot of the page, compare it with the reference, and fix it until they match.',
    how: null },
  { id: 'show', slide: 'show', stage: 'Kvalitet', tip: 'Vis feilen på et skjermbilde',
    when: 'Når feilen er lettere å se enn å forklare.',
    prompt: 'What\'s wrong here? Write each problem as a prompt.',
    how: 'Én feil: sett en ring rundt den på skjermbildet og skriv «This one.»' },
  { id: 'fails', slide: 'fails', stage: 'Kvalitet', tip: 'Ny session når agenten bare fikser symptomer',
    when: 'Når den sier «Fikset!» og feilen er der fortsatt.',
    prompt: 'Find the cause. Don\'t fix the symptom.',
    how: 'I en ny session. Den gamle har bestemt seg.' },

  { id: 'ship', slide: 'ship', stage: 'Lansering', tip: 'Lanser før det er perfekt',
    when: 'Når det viktigste virker.',
    prompt: 'Get the site ready for launch.',
    how: 'Ønskelisten venter til etter lansering.' },
  { id: 'free-tier', slide: 'ship', stage: 'Lansering', tip: 'Lanser på gratisnivå',
    when: 'Første versjon, før du vet om noen vil ha det.',
    prompt: 'Set up hosting, a database and email on free tiers: Cloudflare, Supabase and Resend.',
    how: 'Domenet koster rundt 150 kr i året.' },

  { id: 'sessions', slide: 'sessions', stage: 'Arbeidsflyt', tip: 'Én session per oppgave',
    when: 'Når du har flere ting på gang.',
    prompt: 'Keep track of the other sessions, and tell me when one is waiting for me.',
    how: 'Skriv det i en egen master-session.' },
  { id: 'global-md', slide: 'global-md', stage: 'Arbeidsflyt', tip: 'Global CLAUDE.md for vanene dine',
    when: 'Når du sier det samme til hver ny session.',
    prompt: '# Answers\nShort. Say what isn\'t tested.\n\n# Habits\nKeep the instruction files up to date as part of the task.\n\n# Projects\n[short name] = [folder], [what it is]',
    how: 'Legg den i ~/.claude/CLAUDE.md. Alle sessions leser den først.' },
  { id: 'effort', slide: 'effort', stage: 'Arbeidsflyt', tip: 'Medium effort er nok',
    when: 'Nesten alltid.',
    prompt: null,
    how: 'Velg medium i modellvalget. Høyere gir flere runder med tvil, ikke bedre svar.' },
  { id: 'helpers', slide: 'helpers', stage: 'Arbeidsflyt', tip: 'Hjelpere til research, ikke jobben',
    when: 'Når agenten vil dele jobben ut.',
    prompt: 'Do the work yourself. Only use helpers to find things out.',
    how: null },
  { id: 'watchdog', slide: 'watchdog', stage: 'Arbeidsflyt', tip: 'En vakt hvert 10. minutt',
    when: 'Når flere sessions jobber mens du er borte.',
    prompt: 'Check all sessions every 10 minutes. Tell me if any are stuck, waiting on each other, or finished without saying so.',
    how: 'Skriv det i master-sessionen.' },
  { id: 'skills', slide: 'skills', stage: 'Arbeidsflyt', tip: 'Gjør det du gjentar til en skill',
    when: 'Når du skriver den samme lange prompten for tredje gang.',
    prompt: 'Make a skill out of this, so next time I can do it in one line.',
    how: null },
  { id: 'remote', slide: 'remote', stage: 'Arbeidsflyt', tip: 'Varsel når sessionen trenger deg',
    when: 'Når du går fra maskinen.',
    prompt: null,
    how: 'Slå på varsler i Claude-appen, og svar fra telefonen. Er maskinen av, start en cloud session.' },
  { id: 'gateway', slide: 'gateway', stage: 'Arbeidsflyt', tip: 'La agenten følge andre team',
    when: 'Når du venter på noe et annet team lager.',
    prompt: 'Keep track of [the team\'s] builds. Tell me what we can build now, and what is still blocked.',
    how: null },

  { id: 'asset-loop', slide: 'asset-loop', stage: 'Bak kulissene', tip: 'Claude og ChatGPT via én fil',
    when: 'Når to verktøy skal jobbe sammen uten deg i midten.',
    prompt: 'Write your requests in [file].md: what you need, where it should go, and the status. Pick up whatever is finished.',
    how: 'Den andre siden leser den samme filen, leverer og merker bestillingen som ferdig.' },
];

export const STAGES_ORDER = ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering', 'Arbeidsflyt', 'Bak kulissene'];
