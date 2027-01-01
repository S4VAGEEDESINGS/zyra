import type { Language } from "../types";

export const APP_VERSION = "2.1.24";

export type ChangeKind = "new" | "improved" | "fixed";

export interface ChangelogChange {
  kind: ChangeKind;
  text: Record<Language, string>;
}

export interface ChangelogRelease {
  version: string;
  date: string;
  changes: ChangelogChange[];
}

function c(
  kind: ChangeKind,
  en: string,
  es: string,
  fr: string,
  de: string,
  pt: string,
): ChangelogChange {
  return { kind, text: { en, es, fr, de, pt } };
}

export const CHANGELOG: ChangelogRelease[] = [
  {
    version: "2.1.24",
    date: "2027-01-02",
    changes: [
      c(
        "new",
        "Security hardening: all local data (tasks, notes, messages, settings, sessions, attachments and demo accounts) is now encrypted at rest with AES-256-GCM, and in the desktop app the master key is protected by Windows DPAPI. Cloud sessions are stored encrypted too, and Settings → Security now shows the protection status.",
        "Blindaje de seguridad: todos los datos locales (tareas, notas, mensajes, ajustes, sesiones, adjuntos y cuentas demo) se cifran ahora en reposo con AES-256-GCM, y en la app de escritorio la clave maestra está protegida con Windows DPAPI. Las sesiones en la nube también se guardan cifradas, y Ajustes → Seguridad muestra ahora el estado de protección.",
        "Renforcement de la sécurité : toutes les données locales (tâches, notes, messages, réglages, sessions, pièces jointes et comptes démo) sont désormais chiffrées au repos en AES-256-GCM, et dans l'app de bureau la clé maître est protégée par Windows DPAPI. Les sessions cloud sont aussi stockées chiffrées, et Réglages → Sécurité affiche l'état de protection.",
        "Sicherheits-Härtung: Alle lokalen Daten (Aufgaben, Notizen, Nachrichten, Einstellungen, Sitzungen, Anhänge und Demo-Konten) werden jetzt im Ruhezustand mit AES-256-GCM verschlüsselt, und in der Desktop-App ist der Hauptschlüssel durch Windows DPAPI geschützt. Cloud-Sitzungen werden ebenfalls verschlüsselt gespeichert, und Einstellungen → Sicherheit zeigt jetzt den Schutzstatus.",
        "Reforço de segurança: todos os dados locais (tarefas, notas, mensagens, definições, sessões, anexos e contas demo) são agora cifrados em repouso com AES-256-GCM, e na app de ambiente de trabalho a chave mestra é protegida pelo Windows DPAPI. As sessões na nuvem também são guardadas cifradas, e Definições → Segurança mostra agora o estado de proteção.",
      ),
      c(
        "improved",
        "Passwords (including legacy demo accounts) are hashed with PBKDF2-SHA256 (210,000 rounds), the PIN lock uses PBKDF2 with a progressive cooldown after failed attempts and upgrades old PIN hashes automatically, note HTML is sanitized before rendering/exporting, the app ships a strict Content Security Policy and shared projects/friends/messages now have server-side permission checks in Supabase.",
        "Las contraseñas (incluidas las cuentas demo antiguas) se guardan con PBKDF2-SHA256 (210.000 rondas), el bloqueo PIN usa PBKDF2 con espera progresiva tras fallos y actualiza automáticamente los PIN antiguos, el HTML de las notas se sanea antes de mostrarlo/exportarlo, la app incluye una política CSP estricta y los proyectos compartidos/amigos/mensajes ahora tienen comprobaciones de permisos en el servidor de Supabase.",
        "Les mots de passe (y compris les anciens comptes démo) sont hachés avec PBKDF2-SHA256 (210 000 tours), le verrouillage PIN utilise PBKDF2 avec attente progressive après échecs et met à niveau automatiquement les anciens PIN, le HTML des notes est nettoyé avant affichage/export, l'app applique une CSP stricte et les projets partagés/amis/messages ont désormais des contrôles de permissions côté serveur dans Supabase.",
        "Passwörter (inklusive alter Demo-Konten) werden mit PBKDF2-SHA256 (210.000 Runden) gehasht, die PIN-Sperre nutzt PBKDF2 mit progressiver Wartezeit nach Fehlversuchen und aktualisiert alte PIN-Hashes automatisch, Notiz-HTML wird vor Anzeige/Export bereinigt, die App nutzt eine strenge CSP und geteilte Projekte/Freunde/Nachrichten haben jetzt serverseitige Berechtigungsprüfungen in Supabase.",
        "As palavras-passe (incluindo contas demo antigas) são guardadas com PBKDF2-SHA256 (210 000 rondas), o bloqueio PIN usa PBKDF2 com espera progressiva após falhas e atualiza automaticamente PINs antigos, o HTML das notas é limpo antes de mostrar/exportar, a app inclui uma CSP rigorosa e projetos partilhados/amigos/mensagens têm agora verificações de permissões no servidor Supabase.",
      ),
    ],
  },
  {
    version: "2.1.23",
    date: "2027-01-01",
    changes: [
      c(
        "improved",
        "Calendar now fits the window without scrolling: compact top bar, month grid rows adapt to the available height, the week/day timeline shows the whole day at a glance and Agenda and Upcoming moved to a right sidebar so everything is visible at once.",
        "El calendario ahora cabe en la ventana sin hacer scroll: barra superior compacta, las filas del mes se adaptan a la altura disponible, la línea temporal semanal/diaria muestra todo el día de un vistazo y Agenda y Próximos pasan a una barra lateral derecha para verlo todo a la vez.",
        "Le calendrier tient désormais dans la fenêtre sans défilement : barre supérieure compacte, lignes du mois adaptées à la hauteur disponible, la chronologie semaine/jour affiche toute la journée d'un coup d'œil et Agenda et À venir passent dans une barre latérale à droite pour tout voir en même temps.",
        "Der Kalender passt jetzt ohne Scrollen ins Fenster: kompakte obere Leiste, Monatszeilen passen sich der verfügbaren Höhe an, die Wochen-/Tages-Zeitleiste zeigt den ganzen Tag auf einen Blick und Agenda sowie Demnächst wandern in eine rechte Seitenleiste, sodass alles gleichzeitig sichtbar ist.",
        "O calendário agora cabe na janela sem fazer scroll: barra superior compacta, as linhas do mês adaptam-se à altura disponível, a linha temporal semana/dia mostra o dia inteiro de uma vez e Agenda e Próximos passam para uma barra lateral à direita para ver tudo ao mesmo tempo.",
      ),
    ],
  },
  {
    version: "2.1.22",
    date: "2027-01-01",
    changes: [
      c(
        "improved",
        "Calendar completely redesigned: new hero header with the period title, stats and navigation, a cleaner month grid with colour-coded event chips, a polished week/day timeline with modern event blocks and reminders strip, quick empty states with an add-event button, and rebuilt Agenda and Upcoming cards.",
        "Calendario rediseñado por completo: nueva cabecera con el período, estadísticas y navegación, cuadrícula mensual más limpia con eventos de colores, línea temporal semanal/diaria más pulida con bloques de eventos modernos y franja de recordatorios, estados vacíos con botón para crear evento y tarjetas de Agenda y Próximos renovadas.",
        "Calendrier entièrement repensé : nouvel en-tête avec la période, les statistiques et la navigation, grille mensuelle plus propre avec événements colorés, chronologie semaine/jour modernisée avec blocs d'événements et bande de rappels, états vides avec bouton de création d'événement et cartes Agenda et À venir retravaillées.",
        "Kalender komplett neu gestaltet: neuer Hero-Kopf mit Zeitraum, Statistiken und Navigation, aufgeräumtes Monatsraster mit farbigen Ereignis-Chips, moderne Wochen-/Tages-Zeitleiste mit Ereignisblöcken und Erinnerungsleiste, aufgeräumte Leerzustände mit Termin-Schaltfläche sowie neu gestaltete Agenda- und Demnächst-Karten.",
        "Calendário totalmente redesenhado: novo cabeçalho com o período, estatísticas e navegação, grelha mensal mais limpa com eventos coloridos, linha temporal semana/dia modernizada com blocos de eventos e faixa de lembretes, estados vazios com botão para criar evento e cartões de Agenda e Próximos renovados.",
      ),
    ],
  },
  {
    version: "2.1.21",
    date: "2027-01-01",
    changes: [
      c(
        "improved",
        "Recent activity now lives inside each project instead of the Projects page: press the new Activity button on any shared project card or in the board header to see only that project's updates, so changes from multiple projects never mix.",
        "La actividad reciente ahora está dentro de cada proyecto en lugar de en la página de Proyectos: pulsa el nuevo botón Actividad en cualquier tarjeta de proyecto compartido o en la cabecera del tablero para ver solo las novedades de ese proyecto, así los cambios de varios proyectos no se mezclan.",
        "L'activité récente est maintenant dans chaque projet au lieu de la page Projets : appuie sur le nouveau bouton Activité sur une carte de projet partagé ou dans l'en-tête du tableau pour voir uniquement les mises à jour de ce projet, sans mélanger plusieurs projets.",
        "Die letzte Aktivität befindet sich jetzt in jedem Projekt statt auf der Projekte-Seite: Klicke bei einer geteilten Projektkarte oder in der Board-Kopfzeile auf die neue Schaltfläche Aktivität, um nur die Updates dieses Projekts zu sehen – so vermischen sich mehrere Projekte nicht.",
        "A atividade recente agora fica dentro de cada projeto em vez da página Projetos: usa o novo botão Atividade em qualquer cartão de projeto partilhado ou no cabeçalho do quadro para ver apenas as novidades desse projeto, sem misturar alterações de vários projetos.",
      ),
    ],
  },
  {
    version: "2.1.20",
    date: "2027-01-01",
    changes: [
      c(
        "new",
        "Projects page now has a Recent activity card before entering any project: see who invited or joined, who added, edited, moved or deleted board notes, who posted chat notes or shared files and who edited project details, across all your projects with relative time. Click an update to jump straight to that project or its chat.",
        "La página de Proyectos ahora muestra una tarjeta de Actividad reciente antes de entrar a cualquier proyecto: mira quién invitó o se unió, quién añadió, editó, movió o eliminó notas del tablero, quién publicó notas o compartió archivos en el chat y quién editó los datos del proyecto, de todos tus proyectos con hora relativa. Pulsa una novedad para ir directo a ese proyecto o su chat.",
        "La page Projets affiche désormais une carte Activité récente avant d'entrer dans un projet : vois qui a invité ou rejoint, qui a ajouté, modifié, déplacé ou supprimé des notes du tableau, qui a publié des notes ou partagé des fichiers dans le chat et qui a modifié les infos du projet, sur tous tes projets avec l'heure relative. Clique sur une mise à jour pour ouvrir le projet ou son chat.",
        "Die Projekte-Seite zeigt jetzt vor dem Öffnen eines Projekts eine Karte „Letzte Aktivität“: Sieh, wer eingeladen hat oder beigetreten ist, wer Board-Notizen hinzugefügt, bearbeitet, verschoben oder gelöscht hat, wer Chat-Notizen gepostet oder Dateien geteilt hat und wer Projektdetails bearbeitet hat – projektübergreifend mit relativer Zeit. Klicke auf ein Update, um direkt zum Projekt oder Chat zu springen.",
        "A página Projetos agora mostra um cartão de Atividade recente antes de entrar em qualquer projeto: vê quem convidou ou se juntou, quem adicionou, editou, moveu ou eliminou notas do quadro, quem publicou notas ou partilhou ficheiros no chat e quem editou os detalhes do projeto, em todos os teus projetos com tempo relativo. Clica numa novidade para abrir logo esse projeto ou o seu chat.",
      ),
    ],
  },
  {
    version: "2.1.19",
    date: "2027-01-01",
    changes: [
      c(
        "fixed",
        "Downloading files in the project chat now saves them natively in the app to your Downloads folder (with automatic name deduplication and a confirmation message showing the path), so it works in the desktop app for every member.",
        "La descarga de archivos del chat del proyecto ahora los guarda de forma nativa en la app dentro de tu carpeta Descargas (con nombre duplicado evitado automáticamente y un aviso con la ruta), así funciona en la app de escritorio para cualquier miembro.",
        "Le téléchargement des fichiers du chat de projet les enregistre désormais nativement dans l'application, dans ton dossier Téléchargements (avec renommage automatique en cas de doublon et un message indiquant le chemin), ce qui fonctionne dans l'app de bureau pour chaque membre.",
        "Das Herunterladen von Dateien im Projekt-Chat speichert sie jetzt nativ in der App im Ordner „Downloads“ (mit automatischer Namensanpassung und einer Bestätigung mit Pfad), sodass es in der Desktop-App für jedes Mitglied funktioniert.",
        "O download de ficheiros no chat do projeto agora guarda-os nativamente na app, na tua pasta Transferências (com renomeação automática em caso de duplicado e um aviso com o caminho), por isso funciona na app de ambiente de trabalho para qualquer membro.",
      ),
    ],
  },
  {
    version: "2.1.18",
    date: "2027-01-01",
    changes: [
      c(
        "fixed",
        "Downloading files from the project chat now works properly: image previews and file chips save the file to your device with its original name instead of trying to open a blocked popup.",
        "La descarga de archivos del chat del proyecto ya funciona correctamente: las miniaturas y los archivos se guardan en tu dispositivo con su nombre original en lugar de intentar abrir una ventana emergente bloqueada.",
        "Le téléchargement des fichiers du chat de projet fonctionne désormais : les aperçus d'images et les fichiers sont enregistrés sur ton appareil avec leur nom d'origine au lieu d'ouvrir une fenêtre bloquée.",
        "Das Herunterladen von Dateien aus dem Projekt-Chat funktioniert jetzt: Bildvorschauen und Dateien werden mit ihrem Originalnamen auf deinem Gerät gespeichert, statt ein blockiertes Popup zu öffnen.",
        "O download de ficheiros do chat do projeto já funciona corretamente: as miniaturas e os ficheiros são guardados no teu dispositivo com o nome original em vez de tentar abrir uma janela bloqueada.",
      ),
    ],
  },
  {
    version: "2.1.17",
    date: "2027-01-01",
    changes: [
      c(
        "new",
        "Project chat now supports file attachments: attach up to 3 files per note (max 1 MB each) with image previews and download for any file. Choose when the files expire — after 10 minutes, 1 hour, 24 hours, 7 days or 30 days — or keep them forever; expired files are removed automatically, even after reopening the app.",
        "El chat de proyectos ahora admite archivos adjuntos: adjunta hasta 3 archivos por nota (máx. 1 MB cada uno) con vista previa de imágenes y descarga para cualquier archivo. Elige cuándo caducan —a los 10 minutos, 1 hora, 24 horas, 7 días o 30 días— o guárdalos para siempre; los archivos caducados se eliminan automáticamente, incluso al volver a abrir la app.",
        "Le chat de projet prend désormais en charge les pièces jointes : joins jusqu'à 3 fichiers par note (max 1 Mo chacun) avec aperçu des images et téléchargement pour tout fichier. Choisis leur expiration — après 10 minutes, 1 heure, 24 heures, 7 jours ou 30 jours — ou garde-les pour toujours ; les fichiers expirés sont supprimés automatiquement, même après avoir rouvert l'app.",
        "Der Projekt-Chat unterstützt jetzt Dateianhänge: Hänge bis zu 3 Dateien pro Notiz an (max. 1 MB pro Datei) mit Bildvorschau und Download für jede Datei. Wähle den Ablauf — nach 10 Minuten, 1 Stunde, 24 Stunden, 7 Tagen oder 30 Tagen — oder behalte sie für immer; abgelaufene Dateien werden automatisch entfernt, auch nach dem Neustart der App.",
        "O chat de projetos agora suporta anexos: anexa até 3 ficheiros por nota (máx. 1 MB cada) com pré-visualização de imagens e transferência para qualquer ficheiro. Escolhe quando expiram — após 10 minutos, 1 hora, 24 horas, 7 dias ou 30 dias — ou guarda-os para sempre; os ficheiros expirados são removidos automaticamente, mesmo depois de reabrir a app.",
      ),
    ],
  },
  {
    version: "2.1.16",
    date: "2027-01-01",
    changes: [
      c(
        "new",
        "Shared projects now have a group chat with sticky notes: press the Chat button on any shared project (card or board) to post colourful post-it notes for your team, pick the note colour and delete your own notes. New notes trigger an in-app notification so the other person knows what changed.",
        "Los proyectos compartidos ahora tienen chat grupal con notas adhesivas: pulsa el botón Chat en cualquier proyecto compartido (tarjeta o tablero) para publicar notas estilo post-it de colores para tu equipo, elegir el color y borrar tus propias notas. Las notas nuevas generan una notificación en la app para avisar a la otra persona de lo que ha cambiado.",
        "Les projets partagés ont désormais un chat de groupe avec post-it : appuie sur le bouton Chat d'un projet partagé (carte ou tableau) pour publier des post-it colorés pour ton équipe, choisir la couleur et supprimer tes propres notes. Les nouvelles notes déclenchent une notification dans l'app pour prévenir l'autre personne de ce qui a changé.",
        "Geteilte Projekte haben jetzt einen Gruppen-Chat mit Haftnotizen: Klicke bei einem geteilten Projekt (Karte oder Board) auf Chat, um bunte Post-it-Notizen für dein Team zu posten, die Farbe zu wählen und eigene Notizen zu löschen. Neue Notizen erzeugen eine In-App-Benachrichtigung, damit die andere Person über Änderungen informiert wird.",
        "Os projetos partilhados agora têm chat de grupo com notas adesivas: usa o botão Chat em qualquer projeto partilhado (cartão ou quadro) para publicar notas post-it coloridas para a tua equipa, escolher a cor e apagar as tuas próprias notas. As notas novas geram uma notificação na app para avisar a outra pessoa do que mudou.",
      ),
    ],
  },
  {
    version: "2.1.15",
    date: "2027-01-01",
    changes: [
      c(
        "fixed",
        "Updates always install the newest release: the app re-checks GitHub right before downloading and refreshes the latest version while open, so skipping several versions only takes one update.",
        "Las actualizaciones siempre instalan la última versión: la app vuelve a comprobar GitHub justo antes de descargar y refresca la versión más reciente mientras está abierta, así que saltarse varias versiones solo requiere una actualización.",
        "Les mises à jour installent toujours la dernière version : l'application revérifie GitHub juste avant le téléchargement et actualise la dernière version pendant qu'elle est ouverte, donc sauter plusieurs versions ne demande qu'une seule mise à jour.",
        "Updates installieren immer die neueste Version: Die App prüft GitHub direkt vor dem Download erneut und aktualisiert die neueste Version im laufenden Betrieb, sodass mehrere übersprungene Versionen nur ein Update erfordern.",
        "As atualizações sempre instalam a versão mais recente: o app verifica o GitHub novamente logo antes de baixar e atualiza a versão mais recente enquanto está aberto, então pular várias versões exige apenas uma atualização.",
      ),
    ],
  },
  {
    version: "2.1.14",
    date: "2027-01-01",
    changes: [
      c(
        "fixed",
        "Daily goals can now only be marked or unmarked for today: past and future days are locked so nobody can backfill or cheat.",
        "Los objetivos diarios solo se pueden marcar o desmarcar el día de hoy: los días pasados y futuros quedan bloqueados para evitar trampas.",
        "Les objectifs quotidiens ne peuvent désormais être cochés ou décochés que pour aujourd'hui : les jours passés et futurs sont verrouillés pour éviter toute triche.",
        "Tagesziele können jetzt nur noch für heute abgehakt oder entfernt werden: Vergangene und zukünftige Tage sind gesperrt, um Schummeln zu verhindern.",
        "Os objetivos diários agora só podem ser marcados ou desmarcados no dia de hoje: dias passados e futuros ficam bloqueados para evitar trapaças.",
      ),
    ],
  },
  {
    version: "2.1.13",
    date: "2026-12-30",
    changes: [
      c(
        "improved",
        "Goals section redesigned: goals and daily goals now live on the same page with a stats overview, richer goal cards (deadlines, milestones, quick progress) and a polished weekly tracker.",
        "Apartado Metas rediseñado: metas y objetivos diarios ahora se ven juntos en la misma página con un resumen de estadísticas, tarjetas de meta más completas (fechas límite, hitos, progreso rápido) y un registro semanal más pulido.",
        "Section Objectifs repensée : objectifs et objectifs quotidiens sont désormais sur la même page avec un aperçu statistique, des cartes d'objectif enrichies (échéances, jalons, progression rapide) et un suivi hebdomadaire soigné.",
        "Zielbereich neu gestaltet: Ziele und Tagesziele erscheinen jetzt auf derselben Seite mit einer Statistikübersicht, reicheren Zielkarten (Fristen, Meilensteine, schneller Fortschritt) und einem aufgewerteten Wochen-Tracker.",
        "Seção Metas redesenhada: metas e objetivos diários agora ficam na mesma página com um resumo de estatísticas, cartões de meta mais completos (prazos, marcos, progresso rápido) e um acompanhamento semanal refinado.",
      ),
      c(
        "new",
        "Daily goals now have an active-days schedule: choose which weekdays each habit applies to, and only scheduled days can be checked off (rest days are shown muted).",
        "Los objetivos diarios ahora tienen días activos: elige qué días de la semana aplica cada hábito y solo se pueden marcar los días activos (los días de descanso se muestran apagados).",
        "Les objectifs quotidiens ont désormais des jours actifs : choisissez les jours de la semaine de chaque habitude et seuls les jours actifs peuvent être cochés (les jours de repos sont grisés).",
        "Tagesziele haben jetzt aktive Tage: Wähle die Wochentage für jede Gewohnheit, und nur aktive Tage können abgehakt werden (Ruhetage werden gedimmt angezeigt).",
        "Os objetivos diários agora têm dias ativos: escolha os dias da semana de cada hábito e só os dias ativos podem ser marcados (os dias de descanso aparecem apagados).",
      ),
    ],
  },
  {
    version: "2.1.12",
    date: "2026-12-30",
    changes: [
      c(
        "improved",
        "Tools section completely redesigned: grouped tool dock, tool header, and polished layouts for every tool (calculator with keypad and history, circular stopwatch and timer, password strength meter, converter cards, color picker, split Markdown editor/preview, drag-and-drop image editor, text counter and system info cards).",
        "Apartado Herramientas rediseñado por completo: dock agrupado, cabecera de herramienta y diseños renovados para todas (calculadora con teclado e historial, cronómetro y temporizador circulares, medidor de seguridad de contraseñas, tarjetas de conversión, selector de color, editor/vista previa Markdown, editor de imágenes con arrastrar y soltar, contador de texto y tarjetas de sistema).",
        "Section Outils entièrement repensée : dock groupé, en-tête d'outil et mises en page soignées pour chaque outil (calculatrice avec clavier et historique, chronomètre et minuteur circulaires, indicateur de force du mot de passe, cartes de conversion, sélecteur de couleur, éditeur/aperçu Markdown, éditeur d'images par glisser-déposer, compteur de texte et cartes système).",
        "Werkzeugbereich komplett neu gestaltet: gruppiertes Dock, Werkzeug-Kopfzeile und aufgewertete Layouts für alle Werkzeuge (Rechner mit Tastatur und Verlauf, runder Sekundenzeiger und Timer, Passwortstärke-Anzeige, Umrechnungskarten, Farbwähler, geteilter Markdown-Editor/Vorschau, Bildeditor mit Drag & Drop, Textzähler und Systeminfo-Karten).",
        "Seção Ferramentas totalmente redesenhada: dock agrupado, cabeçalho da ferramenta e layouts refinados para todas (calculadora com teclado e histórico, cronômetro e timer circulares, medidor de força de senha, cartões de conversão, seletor de cor, editor/pré-visualização Markdown, editor de imagens com arrastar e soltar, contador de texto e cartões de sistema).",
      ),
      c(
        "fixed",
        "Calculator now includes the + key, live result preview and a history panel; image editor accepts drag and drop.",
        "La calculadora ahora incluye la tecla +, vista previa del resultado en vivo y panel de historial; el editor de imágenes acepta arrastrar y soltar.",
        "La calculatrice inclut désormais la touche +, l'aperçu du résultat en direct et un panneau d'historique ; l'éditeur d'images accepte le glisser-déposer.",
        "Der Rechner enthält jetzt die +-Taste, Live-Ergebnisvorschau und ein Verlaufsfenster; der Bildeditor unterstützt Drag & Drop.",
        "A calculadora agora inclui a tecla +, pré-visualização do resultado ao vivo e painel de histórico; o editor de imagens aceita arrastar e soltar.",
      ),
    ],
  },
  {
    version: "2.1.11",
    date: "2026-12-30",
    changes: [
      c(
        "improved",
        "Personalization Studio redesigned: hero header with active theme summary, modern tabs and richer live previews for themes, backgrounds and fonts.",
        "Estudio de personalización rediseñado: cabecera con resumen del tema activo, pestañas modernas y vistas previas más ricas para temas, fondos y fuentes.",
        "Studio de personnalisation repensé : en-tête avec résumé du thème actif, onglets modernes et aperçus plus riches pour thèmes, fonds et polices.",
        "Personalisierungsstudio neu gestaltet: Kopfzeile mit Übersicht des aktiven Themes, moderne Tabs und reichhaltigere Vorschauen für Themes, Hintergründe und Schriften.",
        "Estúdio de personalização redesenhado: cabeçalho com resumo do tema ativo, abas modernas e pré-visualizações mais ricas para temas, fundos e fontes.",
      ),
      c(
        "new",
        "All appearance options now live in Personalization: accent colors, themes, backgrounds, font size and family, custom wallpaper, corner radius, glass blur, UI scale, density, date and time formats, reduce motion and high contrast.",
        "Todas las opciones de apariencia ahora están en Personalización: colores de acento, temas, fondos, tamaño y familia de fuente, fondo personalizado, radio de esquinas, cristal, escala de interfaz, densidad, formatos de fecha y hora, reducir movimiento y alto contraste.",
        "Toutes les options d'apparence sont désormais dans Personnalisation : couleurs d'accent, thèmes, fonds, taille et famille de police, fond d'écran personnalisé, rayon des coins, flou du verre, échelle de l'interface, densité, formats de date et d'heure, réduction des mouvements et contraste élevé.",
        "Alle Darstellungsoptionen befinden sich jetzt in der Personalisierung: Akzentfarben, Themes, Hintergründe, Schriftgröße und -familie, eigenes Hintergrundbild, Eckenradius, Glasunschärfe, UI-Skalierung, Dichte, Datums- und Zeitformate, Bewegungen reduzieren und hoher Kontrast.",
        "Todas as opções de aparência agora ficam em Personalização: cores de destaque, temas, fundos, tamanho e família da fonte, papel de parede personalizado, raio dos cantos, desfoque do vidro, escala da interface, densidade, formatos de data e hora, reduzir movimento e alto contraste.",
      ),
      c(
        "improved",
        "Settings is now focused on language, profile, notifications, weather, productivity, focus, data, updates, shortcuts, security and system.",
        "Ajustes ahora se centra en idioma, perfil, notificaciones, clima, productividad, enfoque, datos, actualizaciones, atajos, seguridad y sistema.",
        "Paramètres se concentre désormais sur la langue, le profil, les notifications, la météo, la productivité, la concentration, les données, les mises à jour, les raccourcis, la sécurité et le système.",
        "Einstellungen konzentrieren sich jetzt auf Sprache, Profil, Benachrichtigungen, Wetter, Produktivität, Fokus, Daten, Updates, Tastenkürzel, Sicherheit und System.",
        "Configurações agora foca em idioma, perfil, notificações, clima, produtividade, foco, dados, atualizações, atalhos, segurança e sistema.",
      ),
    ],
  },
  {
    version: "2.1.10",
    date: "2026-12-30",
    changes: [
      c(
        "improved",
        "Projects: click a note card to open a large read-only view with its full content and comments.",
        "Proyectos: haz clic en una nota para abrirla en grande en modo solo lectura con todo su contenido y comentarios.",
        "Projets : cliquez sur une note pour l'ouvrir en grand en lecture seule avec tout son contenu et ses commentaires.",
        "Projekte: Klicke auf eine Notiz, um sie groß in schreibgeschützter Ansicht mit allen Inhalten und Kommentaren zu öffnen.",
        "Projetos: clique em uma nota para abri-la em tamanho grande em modo somente leitura com todo o conteúdo e comentários.",
      ),
    ],
  },
  {
    version: "2.1.9",
    date: "2026-12-30",
    changes: [
      c(
        "new",
        "New “What's new” section with the full changelog of every version.",
        "Nuevo apartado «Cambios» con el historial completo de novedades de cada versión.",
        "Nouvelle section « Nouveautés » avec l'historique complet des changements de chaque version.",
        "Neuer Bereich „Neuigkeiten“ mit dem vollständigen Änderungsverlauf aller Versionen.",
        "Nova seção “Novidades” com o histórico completo de mudanças de cada versão.",
      ),
      c(
        "new",
        "After an update, a one-time summary shows everything that changed in the new version.",
        "Al actualizar, se muestra una vez un resumen de todo lo que ha cambiado en la nueva versión.",
        "Après une mise à jour, un résumé unique présente tout ce qui a changé dans la nouvelle version.",
        "Nach einem Update wird einmalig eine Zusammenfassung aller Änderungen der neuen Version angezeigt.",
        "Após uma atualização, um resumo único mostra tudo o que mudou na nova versão.",
      ),
      c(
        "improved",
        "The update notice now lists the highlights and links to the complete history.",
        "El aviso de actualización ahora muestra las novedades y enlaza al historial completo.",
        "L'avis de mise à jour affiche désormais les points clés et renvoie à l'historique complet.",
        "Der Update-Hinweis zeigt jetzt die Highlights und verlinkt zum vollständigen Verlauf.",
        "O aviso de atualização agora lista os destaques e leva ao histórico completo.",
      ),
      c(
        "improved",
        "Changelog fully translated into English, Spanish, French, German and Portuguese.",
        "Historial de cambios traducido por completo a inglés, español, francés, alemán y portugués.",
        "Journal des modifications entièrement traduit en anglais, espagnol, français, allemand et portugais.",
        "Änderungsverlauf vollständig ins Englische, Spanische, Französische, Deutsche und Portugiesische übersetzt.",
        "Histórico de mudanças totalmente traduzido para inglês, espanhol, francês, alemão e português.",
      ),
    ],
  },
  {
    version: "2.1.8",
    date: "2026-12-30",
    changes: [
      c(
        "new",
        "New Friends section: search people by email or username and send friend requests.",
        "Nuevo apartado Amigos: busca personas por correo o usuario y envía solicitudes de amistad.",
        "Nouvelle section Amis : recherchez des personnes par e-mail ou pseudo et envoyez des demandes d'ami.",
        "Neuer Bereich Freunde: Personen per E-Mail oder Benutzername suchen und Freundschaftsanfragen senden.",
        "Nova seção Amigos: busque pessoas por e-mail ou usuário e envie solicitações de amizade.",
      ),
      c(
        "new",
        "Direct mobile-style chat with history, read receipts, unread badges and realtime delivery.",
        "Chat directo estilo móvil con historial, confirmaciones de lectura, contadores sin leer y entrega en tiempo real.",
        "Chat direct façon mobile avec historique, accusés de lecture, badges non lus et réception en temps réel.",
        "Direkter Chat im Messenger-Stil mit Verlauf, Lesebestätigungen, Ungelesen-Zählern und Echtzeit-Übertragung.",
        "Chat direto estilo celular com histórico, confirmações de leitura, contadores de não lidos e entrega em tempo real.",
      ),
      c(
        "new",
        "Invite friends to projects from the chat or from Share project with one click.",
        "Invita a tus amigos a proyectos desde el chat o desde Compartir proyecto con un clic.",
        "Invitez vos amis à des projets depuis le chat ou depuis Partager le projet en un clic.",
        "Lade Freunde direkt aus dem Chat oder über Projekt teilen mit einem Klick zu Projekten ein.",
        "Convide amigos para projetos pelo chat ou por Compartilhar projeto com um clique.",
      ),
      c(
        "improved",
        "Notifications for new friend requests and messages, with sound.",
        "Notificaciones de solicitudes y mensajes nuevos, con sonido.",
        "Notifications pour les nouvelles demandes d'ami et messages, avec son.",
        "Benachrichtigungen für neue Freundschaftsanfragen und Nachrichten, mit Ton.",
        "Notificações de novas solicitações e mensagens, com som.",
      ),
    ],
  },
  {
    version: "2.1.7",
    date: "2026-12-30",
    changes: [
      c(
        "new",
        "Post-its tab inside Notes with realistic sticky notes: pastel paper, tape, pin, folded corner and shadow.",
        "Pestaña Post-its dentro de Notas con notas adhesivas realistas: papel pastel, cinta, chincheta, esquina doblada y sombra.",
        "Onglet Post-its dans Notes avec des notes adhésives réalistes : papier pastel, ruban, punaise, coin plié et ombre.",
        "Haftnotizen-Tab in Notizen mit realistischen Klebezetteln: Pastellpapier, Klebeband, Pin, Ecke und Schatten.",
        "Aba Post-its dentro de Notas com notas adesivas realistas: papel pastel, fita, percevejo, dobra e sombra.",
      ),
      c(
        "improved",
        "Complete Notes redesign: groups and notes panels, document-style editor, visible autosave and attachment gallery.",
        "Rediseño completo de Notas: paneles de grupos y lista, editor tipo documento, autoguardado visible y galería de adjuntos.",
        "Refonte complète de Notes : panneaux de groupes et de liste, éditeur type document, enregistrement auto visible et galerie de pièces jointes.",
        "Komplette Neugestaltung von Notizen: Gruppen- und Listenbereiche, Dokument-Editor, sichtbares Autospeichern und Anhangsgalerie.",
        "Redesign completo de Notas: painéis de grupos e lista, editor estilo documento, salvamento automático visível e galeria de anexos.",
      ),
      c(
        "improved",
        "Quick Notes section removed; everything now lives under Notes.",
        "Eliminada la sección Notas rápidas: ahora todo vive dentro de Notas.",
        "Section Notes rapides supprimée : tout se trouve désormais dans Notes.",
        "Bereich Kurznotizen entfernt: Alles befindet sich jetzt unter Notizen.",
        "Seção Notas rápidas removida: agora tudo fica dentro de Notas.",
      ),
    ],
  },
  {
    version: "2.1.6",
    date: "2026-12-30",
    changes: [
      c(
        "improved",
        "Tasks section removed: tasks are now managed as cards in Projects.",
        "Eliminada la sección Tareas: ahora las tareas se gestionan como tarjetas en Proyectos.",
        "Section Tâches supprimée : les tâches se gèrent désormais comme des cartes dans Projets.",
        "Bereich Aufgaben entfernt: Aufgaben werden jetzt als Karten in Projekten verwaltet.",
        "Seção Tarefas removida: agora as tarefas são gerenciadas como cartões em Projetos.",
      ),
      c(
        "fixed",
        "Shortcuts updated: Ctrl+2 opens Calendar and Ctrl+3 opens Notes.",
        "Atajos actualizados: Ctrl+2 abre Calendario y Ctrl+3 abre Notas.",
        "Raccourcis mis à jour : Ctrl+2 ouvre Calendrier et Ctrl+3 ouvre Notes.",
        "Tastenkürzel aktualisiert: Strg+2 öffnet Kalender und Strg+3 öffnet Notizen.",
        "Atalhos atualizados: Ctrl+2 abre Calendário e Ctrl+3 abre Notas.",
      ),
    ],
  },
  {
    version: "2.1.5",
    date: "2026-12-29",
    changes: [
      c(
        "new",
        "Week and Day views now use a real hourly grid (06:00–23:00) with duration-sized blocks, overlap lanes and a live “now” line.",
        "Semana y Día ahora usan una rejilla horaria real (06:00–23:00) con bloques por duración, carriles para solapamientos y línea de «ahora».",
        "Semaine et Jour utilisent une vraie grille horaire (06:00–23:00) avec blocs selon la durée, voies de chevauchement et ligne « maintenant ».",
        "Woche und Tag nutzen jetzt ein echtes Stundenraster (06:00–23:00) mit Blöcken nach Dauer, Überlappungsspuren und Live-Jetzt-Linie.",
        "Semana e Dia agora usam uma grade horária real (06:00–23:00) com blocos por duração, faixas de sobreposição e linha do “agora”.",
      ),
      c(
        "new",
        "Reminders strip in Week and Day headers so they never cover events.",
        "Franja de recordatorios en las cabeceras de Semana y Día para que no tapen los eventos.",
        "Bande de rappels dans les en-têtes Semaine et Jour pour ne jamais masquer les événements.",
        "Erinnerungsleiste in den Kopfzeilen von Woche und Tag, damit sie keine Termine verdecken.",
        "Faixa de lembretes nos cabeçalhos de Semana e Dia para nunca cobrirem eventos.",
      ),
      c(
        "improved",
        "Month view as a clean sheet with hairline grid, highlighted today cell and more readable chips.",
        "Vista de mes tipo hoja con líneas finas, celda de hoy destacada y chips más legibles.",
        "Vue mensuelle en feuille épurée avec quadrillage fin, case du jour mise en avant et étiquettes plus lisibles.",
        "Monatsansicht als klare Fläche mit feinem Raster, hervorgehobener Heute-Zelle und besser lesbaren Chips.",
        "Visão mensal em folha limpa com grade fina, célula de hoje destacada e chips mais legíveis.",
      ),
      c(
        "improved",
        "New hero header with stats and integrated controls.",
        "Nueva cabecera con estadísticas y controles integrados.",
        "Nouvel en-tête avec statistiques et contrôles intégrés.",
        "Neue Kopfzeile mit Statistiken und integrierten Steuerelementen.",
        "Novo cabeçalho com estatísticas e controles integrados.",
      ),
    ],
  },
  {
    version: "2.1.4",
    date: "2026-12-29",
    changes: [
      c(
        "improved",
        "Full-width calendar with larger cells and compact agenda and upcoming panels below.",
        "Calendario a ancho completo con celdas más grandes y paneles de agenda y próximos debajo.",
        "Calendrier pleine largeur avec cases plus grandes et panneaux agenda et à venir en dessous.",
        "Kalender über die volle Breite mit größeren Zellen sowie kompakten Agenda- und Kommend-Panels darunter.",
        "Calendário em largura total com células maiores e painéis de agenda e próximos abaixo.",
      ),
      c(
        "improved",
        "Reminders integrated into the calendar with chips, agenda rows and a dedicated tab.",
        "Recordatorios integrados en el calendario con chips, filas de agenda y pestaña propia.",
        "Rappels intégrés au calendrier avec étiquettes, lignes d'agenda et onglet dédié.",
        "Erinnerungen mit Chips, Agenda-Zeilen und eigenem Tab in den Kalender integriert.",
        "Lembretes integrados ao calendário com chips, linhas de agenda e aba própria.",
      ),
      c(
        "fixed",
        "Correct singular/plural counts and dates localized in all five languages.",
        "Recuentos con singular/plural correctos y fechas localizadas en los cinco idiomas.",
        "Compteurs singulier/pluriel corrects et dates localisées dans les cinq langues.",
        "Korrekte Singular-/Pluralzählungen und Datumsangaben in allen fünf Sprachen.",
        "Contagens de singular/plural corretas e datas localizadas nos cinco idiomas.",
      ),
    ],
  },
  {
    version: "2.1.3",
    date: "2026-12-29",
    changes: [
      c(
        "new",
        "Reminders merged into Calendar as a dedicated tab.",
        "Recordatorios integrados en Calendario como pestaña propia.",
        "Rappels intégrés au Calendrier dans un onglet dédié.",
        "Erinnerungen als eigener Tab in den Kalender integriert.",
        "Lembretes integrados ao Calendário como aba própria.",
      ),
      c(
        "improved",
        "Active reminders appear in month, week, day and upcoming views.",
        "Los recordatorios activos aparecen en mes, semana, día y próximos.",
        "Les rappels actifs apparaissent en mois, semaine, jour et à venir.",
        "Aktive Erinnerungen erscheinen in Monat, Woche, Tag und Kommendes.",
        "Lembretes ativos aparecem em mês, semana, dia e próximos.",
      ),
      c(
        "improved",
        "Reminders removed from the sidebar navigation.",
        "Recordatorios eliminados de la navegación lateral.",
        "Rappels retirés de la navigation latérale.",
        "Erinnerungen aus der Seitenleiste entfernt.",
        "Lembretes removidos da navegação lateral.",
      ),
    ],
  },
  {
    version: "2.1.2",
    date: "2026-12-29",
    changes: [
      c(
        "improved",
        "Automatic update checks periodically, when the window gains focus and when returning to the app.",
        "Comprobación automática de actualizaciones periódica, al enfocar la ventana y al volver a la app.",
        "Vérification automatique des mises à jour périodiquement, au focus de la fenêtre et au retour dans l'application.",
        "Automatische Update-Prüfung regelmäßig, beim Fokussieren des Fensters und bei Rückkehr in die App.",
        "Verificação automática de atualizações periodicamente, ao focar a janela e ao voltar ao app.",
      ),
      c(
        "improved",
        "Background notification when a new version is ready to install.",
        "Notificación en segundo plano cuando hay una versión nueva lista para instalar.",
        "Notification en arrière-plan lorsqu'une nouvelle version est prête à être installée.",
        "Hintergrundbenachrichtigung, wenn eine neue Version zur Installation bereitsteht.",
        "Notificação em segundo plano quando uma nova versão está pronta para instalar.",
      ),
    ],
  },
  {
    version: "2.1.0",
    date: "2026-12-28",
    changes: [
      c(
        "new",
        "Closing the window can now hide ZYRA in the system tray, keeping it running in the background.",
        "Cerrar la ventana ahora puede ocultar ZYRA en la bandeja del sistema, manteniéndola en segundo plano.",
        "Fermer la fenêtre peut désormais masquer ZYRA dans la barre d'état système, en l'exécutant en arrière-plan.",
        "Das Schließen des Fensters kann ZYRA jetzt im Infobereich ausblenden und im Hintergrund weiterlaufen lassen.",
        "Fechar a janela agora pode ocultar o ZYRA na bandeja do sistema, mantendo-o em segundo plano.",
      ),
      c(
        "new",
        "Tray menu with Show ZYRA and Quit, plus a setting to disable it.",
        "Menú de bandeja con Mostrar ZYRA y Salir, además de un ajuste para desactivarlo.",
        "Menu de la barre d'état avec Afficher ZYRA et Quitter, plus un réglage pour le désactiver.",
        "Menü im Infobereich mit ZYRA anzeigen und Beenden sowie einer Einstellung zum Deaktivieren.",
        "Menu da bandeja com Mostrar ZYRA e Sair, além de um ajuste para desativar.",
      ),
    ],
  },
  {
    version: "2.0.9",
    date: "2026-12-27",
    changes: [
      c(
        "fixed",
        "PIN lock screen now overlays the whole interface correctly.",
        "La pantalla de bloqueo PIN ahora se superpone correctamente a toda la interfaz.",
        "L'écran de verrouillage PIN se superpose désormais correctement à toute l'interface.",
        "Der PIN-Sperrbildschirm liegt jetzt korrekt über der gesamten Oberfläche.",
        "A tela de bloqueio PIN agora sobrepõe corretamente toda a interface.",
      ),
      c(
        "improved",
        "Notification sounds with test buttons in Settings.",
        "Sonidos de notificación con botones de prueba en Ajustes.",
        "Sons de notification avec boutons de test dans Paramètres.",
        "Benachrichtigungstöne mit Testschaltflächen in den Einstellungen.",
        "Sons de notificação com botões de teste em Configurações.",
      ),
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-20",
    changes: [
      c(
        "new",
        "ZYRA 2.0 rebuilt from scratch: offline-first SQLite storage, cloud sync, collaborative projects, calendar, notes, goals, focus, statistics, tools and full personalization.",
        "ZYRA 2.0 reescrita desde cero: almacenamiento SQLite offline-first, sincronización en la nube, proyectos colaborativos, calendario, notas, metas, enfoque, estadísticas, herramientas y personalización total.",
        "ZYRA 2.0 réécrite de zéro : stockage SQLite hors ligne, synchronisation cloud, projets collaboratifs, calendrier, notes, objectifs, concentration, statistiques, outils et personnalisation complète.",
        "ZYRA 2.0 von Grund auf neu: Offline-First-SQLite-Speicher, Cloud-Sync, kollaborative Projekte, Kalender, Notizen, Ziele, Fokus, Statistiken, Werkzeuge und volle Personalisierung.",
        "ZYRA 2.0 reescrita do zero: armazenamento SQLite offline-first, sincronização na nuvem, projetos colaborativos, calendário, notas, metas, foco, estatísticas, ferramentas e personalização total.",
      ),
    ],
  },
];

function parseVersion(value: string): number[] {
  return value
    .replace(/^v/i, "")
    .trim()
    .split(/[.\-+]/)
    .map((part) => Number(part) || 0);
}

export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function releaseFor(version: string | null | undefined): ChangelogRelease | null {
  if (!version) return null;
  const clean = version.replace(/^v/i, "").trim();
  return (
    CHANGELOG.find((r) => compareVersions(r.version, clean) === 0) ?? null
  );
}

export function releasesBetween(
  fromExclusive: string,
  toInclusive: string,
): ChangelogRelease[] {
  return CHANGELOG.filter(
    (r) =>
      compareVersions(r.version, fromExclusive) > 0 &&
      compareVersions(r.version, toInclusive) <= 0,
  ).sort((a, b) => compareVersions(b.version, a.version));
}
