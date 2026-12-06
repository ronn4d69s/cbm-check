# CBM Check v0.1

En svensk mobilprototyp med fiktiva kontrollpunkter och tider. Testa listan genom att bocka av enskilda punkter och hela ronderingen, öppna dagens historik och följa Testvarning till en delpunkt. Vid första besöket behöver webbläsaren hämta appen innan den kan öppnas offline. Historiken sparas i webbläsarens IndexedDB och kan försvinna om webbplatsdata rensas.

## Utveckling och publicering

Statiska HTML-, CSS- och JavaScript-filer. Inga paket eller byggsteg. Publicera rotkatalogen på GitHub Pages. Service Worker kräver HTTPS eller localhost. Höj cacheversionen när appfilerna ändras. Testa logiken med `node --test`.

Tid och datum tolkas i Europe/Stockholm. Kalender, listdefinition, exempelvarning, IndexedDB och gränssnitt ligger i separata moduler. Nästa steg är att pröva navigering och avbockning på telefon. Gemensam arbetskalender, varningsregler, Pistolstatus, kommentarer och synk är framtida funktioner.