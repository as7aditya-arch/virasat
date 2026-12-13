# Virāsat — Maison de Haute Joaillerie

*The old, presented new.*

A website for a historic-jewellery house: a Jaipur palace gate that opens onto the site, a four-hundred-year timeline in which one necklace passes from court to court before coming apart into its stones, a collection salon of real-time 3D pieces, and an appointment request letter.

Built with Vite, Three.js, GSAP and Lenis. All jewellery is rendered in real time (custom ray-traced gem shader, physically based metals and pearls).

## Run

```bash
npm install
npm run dev      # http://localhost:5199/index.html  (add ?skip to bypass the gate)
npm run build    # static site in dist/
```

## Your content

- Workshop photos → `public/img/atelier/`: `workshop-floor.jpg`, `sketch-to-wax.jpg`, `setting-under-loupe.jpg`, `hand-raised-collets.jpg`, `polishing.jpg`, `final-inspection.jpg`, `hands-detail.jpg`, `craftsman-final-stone.jpg`
- Team photos → `public/img/team/`: `sameer.jpg`, `craftsman-1.jpg` … `craftsman-4.jpg`
- Appointment form: set `FORM_ENDPOINT` in `src/main.js` to a form service URL (e.g. Formspree). Until then, requests are only stored in the visitor's browser.

## Credits

Royal portraits are public-domain images from Wikimedia Commons. Studio HDRI and textures from Poly Haven (CC0).
