# Olatunbosun Lapite · Portfolio

**Live site: [bosunl.github.io](https://bosunl.github.io)**

My personal portfolio. I'm an Electrical and Computer Engineering student at Princeton (Class of 2028), concentrating in Biomedical Engineering. The site collects my projects in hardware, computer vision, AI research, and data, along with my resume, writing, films, and photography.

## What's on the site

| Page | What it has |
|---|---|
| [Home](https://bosunl.github.io) | Name card with a quick tour of my focus areas, featured projects, and contact links |
| [Projects](https://bosunl.github.io/projects) | All seven projects, filterable by academic, research, hardware, and internship |
| [Resume](https://bosunl.github.io/resume) | Education, experience, skills, and coursework, plus the PDF |
| [Personal](https://bosunl.github.io/personal) | A video essay, a travel film, three papers, a shuffling photo gallery, and a camera, bike, and TV to play with |
| [Contact](https://bosunl.github.io/contact) | Email, LinkedIn, GitHub, and my local time |

### Project case studies

| # | Project | Highlights |
|---|---|---|
| 01 | [ecotera Environmental Health Dashboard](https://bosunl.github.io/projects/ecotera-dashboard) | Internship dashboard that traces rivers upstream and lines up weather and lab data with microplastic samples (in progress) |
| 02 | [Finding Camouflaged People](https://bosunl.github.io/projects/camouflage-detection) | Benchmarked 11 detectors and built a multi-view pipeline that raised recall from 44% to 56% |
| 03 | [SEA-VQA](https://bosunl.github.io/projects/sea-vqa) | Tested six vision-language models on Kenyan cultural images in Swahili, English, and Ateso, with a playable quiz |
| 04 | [SAURS: Ultrasonic Radar](https://bosunl.github.io/projects/saurs) | An Arduino radar that sweeps 180° and maps nearby objects live, with a 3D model you can take apart and a playable radar |
| 05 | [PUnC: 16-Bit Microprocessor](https://bosunl.github.io/projects/punc) | A Verilog computer running LC-3, with a live instruction decoder and a step-through program runner |
| 06 | [Chat126](https://bosunl.github.io/projects/chat126) | A character-level Markov language model, with a text generator you can try |
| 07 | [Atomic Nature of Matter](https://bosunl.github.io/projects/atomic-nature-of-matter) | Estimating Avogadro's number by tracking beads in microscope video, with a live bead tracker |

## How it's built

- Plain HTML, CSS, and JavaScript, with no framework or build step
- Hosted on GitHub Pages
- Fonts: [Archivo](https://fonts.google.com/specimen/Archivo) and [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) from Google Fonts
- Light and dark mode, saved between visits
- The SAURS 3D model uses [three.js](https://threejs.org) (version 0.170.0, MIT license), stored in this repo
- Videos are hosted on YouTube and embedded, which keeps the repository small

## Folder layout

```
.
├── dependables/          files that get replaced often: the resume and both headshots
├── pages/                home (index.html), projects, resume, personal, contact, and the 404 page
├── projects/             one page per case study
├── assets/
│   ├── style.css         styles shared by every page
│   ├── site.js           behavior shared by every page, plus the PUnC and Chat126 demos
│   ├── og-name.png       the preview image shown when a link is shared
│   ├── icons/            browser tab and home screen icons
│   ├── img/              project card art (thumbnails/) and a folder of images per project
│   ├── saurs/            the SAURS 3D model and radar game, with the three.js library they use
│   └── chat126/          sample texts for the Chat126 generator
├── media/                papers, posters, and PUnC design PDFs
├── photos/               the photography gallery, with small copies in photos/small/
├── tools/serve.py        previews the site on your computer
├── favicon.ico           backup icon; browsers look for it here, so it can't go in a folder
└── _config.yml           GitHub Pages settings, which also have to stay here
```

Page and PDF addresses are shared outside this repo, so keep those file names and folders the same. The `permalink` line at the top of each file in `pages/` sets its address: `pages/resume.html` opens at `/resume`, not `/pages/resume`, and `pages/index.html` is the home page. The resume PDF used to be at `/resume.pdf`; the 404 page sends old links to its new spot.

## Updating the site

1. Edit the files in this folder.
2. Preview locally: run `python3 tools/serve.py` here, then open http://localhost:8000. It opens clean addresses like `/projects` the same way GitHub Pages does. Press Ctrl+C to stop it.
3. Commit and push to `main`. GitHub Pages republishes in a minute or two.

| To change | Replace, keeping the same name |
|---|---|
| Resume | `dependables/resume.pdf`, then update the highlights and the "updated" date in `pages/resume.html`, and the date in `pages/index.html` |
| Headshot | `dependables/headshot-square.jpg` (600 × 600, home page) and `dependables/headshot-large.jpg` (about 1400 px wide, opens on click) |
| A paper or poster | the matching PDF in `media/`; posters also have a picture in `assets/img/` |

To add photos to the gallery, put the image in `photos/`, then add an entry to the `photo-list` block near the bottom of `pages/personal.html` with its file name, shape (`L` for landscape or `P` for portrait), and caption. For a faster camera print, also save a small copy under the same name: `sips -Z 560 photos/p51.jpg --out photos/small/p51.jpg`.

## Credits

Project work was done with collaborators credited on each case-study page. The camouflage photos are by artist Liu Bolin, used for research and credited on that page.

© Olatunbosun Lapite. All rights reserved.
