import {strToU8,zipSync} from "fflate";

const shapes=[
  '<circle cx="32" cy="32" r="26"/>',
  '<rect x="5" y="5" width="54" height="54" rx="8"/>',
  '<path d="M32 1 63 32 32 63 1 32Z"/>',
  '<path d="m32 3 28 16v26L32 61 4 45V19Z"/>',
  '<path d="M32 3 63 59H1Z"/>',
  '<path d="M3 19Q32 -8 61 19v29Q32 75 3 48Z"/>',
  '<path d="M2 32 18 5h28l16 27-16 27H18Z"/>',
  '<path d="M4 4h56v29c0 14-13 24-28 30C17 57 4 47 4 33Z"/>',
];
export function libraryFile(slug:string,ro:boolean):File {
  if(slug==="kit-monograme"){
    const files:Record<string,Uint8Array>={};
    const cards:string[]=[];
    for(const [i,shape] of shapes.entries()) for(const letter of "AVYRON"){
      const name="svg/"+letter+"-"+(i+1)+".svg";
      files[name]=strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>'+letter+'</title><g fill="#173d4a">'+shape+'</g><text x="32" y="43" text-anchor="middle" fill="#fff" font-size="29" font-family="Lora,Georgia,serif">'+letter+'</text></svg>');
      cards.push('<a href="'+name+'"><img alt="'+letter+'" width="40" height="40" src="'+name+'"/></a>');
    }
    const card="svg/A-1.svg";
    files["index.html"]=strToU8('<!doctype html><html lang="'+(ro?"ro":"en")+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="'+card+'"><title>AVY Studio · Monogram</title><style>body{max-width:52rem;margin:auto;padding:2rem;font:1rem/1.6 Inter,system-ui}section{display:flex;align-items:center;gap:1rem;flex-wrap:wrap}article{padding:1.5rem;border:1px solid #ccc;border-radius:.6rem}a{padding:.35rem}h1{font-family:Lora,Georgia,serif}</style><h1>AVY Studio · Monogram</h1><section><article><img src="'+card+'" width="60" alt="A"><p>Atelier Nord<br>atelier@example.com</p></article><article>Avatar<br><img src="'+card+'" width="100" alt="A"></article></section><h2>SVG</h2><section>'+cards.join("")+'</section><p>Inter + Lora · SIL Open Font License</p></html>');
    const bytes=zipSync(files);
    return new File([new Uint8Array(bytes).buffer],"avy-monogram.zip",{type:"application/zip"});
  }
  let body:string;
  if(slug==="ghid-performanta-web"){
    body=ro?`# Performanța paginii web

1. Alege paginile de intrare și o acțiune importantă, precum deschiderea meniului. Notează URL-ul, dispozitivul și starea cache-ului. Compară aceeași pagină înainte și după modificare.
2. Pentru LCP urmărește elementul principal vizibil. Dacă fotografia hero apare târziu, verifică dimensiunea descărcării, dimensiunile responsive și momentul în care începe cererea. Ținta bună este cel mult 2,5 s.
3. Pentru INP apasă meniul pe un telefon și urmărește firul principal. Fragmentează calculele lungi și amână codul opțional. Ținta bună este cel mult 200 ms.
4. Pentru CLS încarcă pagina lent și observă ce deplasează textul. Rezervă spațiu imaginilor și mesajelor asincrone. Ținta bună este cel mult 0,1.
5. Înainte de lansare verifică navigarea pe 4G, cu cache gol, apoi repetă cu cache cald. După lansare urmărește percentila 75 din vizitele reale, separat pentru mobil și desktop. Notează data, modificarea și valorile observate.`:`# Web performance field guide

1. Choose an entry page and a task such as opening its menu. Record the URL, device and cache state so the before and after runs are comparable.
2. For LCP identify the largest visible element. When the hero photo appears late, inspect the request start, responsive sizes and transfer size. Aim for 2.5 seconds or less.
3. For INP tap the menu on a phone and inspect main-thread tasks. Split long computations and defer optional scripts. Aim for 200 ms or less.
4. For CLS load the page slowly and watch what moves existing text. Reserve space for images and asynchronous notices. Aim for 0.1 or less.
5. Before release, test the task on a mobile connection with a cold cache, then repeat with a warm cache. After release check the 75th percentile of real visits separately on mobile and desktop. Record the date, change and observed results.`;
    body+="\n\n[Core Web Vitals](https://web.dev/articles/vitals)\n";
  } else if(slug==="declaratie-accesibilitate"){
    body=ro?`# Declarație de accesibilitate pentru [site]

## Domeniu și dată
[Organizație, pagini și aplicații acoperite, data evaluării și data reviziei.]

## Obiectiv și metodă
[Standard și nivel urmărit. Precizați ce ați testat, cu ce dispozitive și tehnologii asistive. Documentați navigarea cu tastatura, formularele, contrastul și zoomul.]

## Rezultate și limitări
[Pentru fiecare problemă descrieți pagina, sarcina afectată, alternativa accesibilă disponibilă, responsabilul și termenul estimat.]

## Contact
[Adresă de contact, informații utile la raportare, termen de răspuns și modalitate de escaladare aplicabilă.] `:`# Accessibility statement for [website]

## Scope and date
[Organisation, covered pages and applications, evaluation date and revision date.]

## Objective and method
[Target standard and level. Record the tasks, devices and assistive technologies tested. Include keyboard navigation, forms, contrast and zoom.]

## Findings and limitations
[For each issue describe the page, affected task, accessible alternative, responsible team and expected resolution date.]

## Contact
[Contact address, information to include in a report, response time and applicable escalation process.]`;
    body+="\n\n[W3C WAI](https://www.w3.org/WAI/planning/statements/)\n";
  } else throw new Error("unknown_library_document");
  return new File([body],slug+"-"+(ro?"ro":"en")+".md",{type:"text/markdown;charset=utf-8"});
}
