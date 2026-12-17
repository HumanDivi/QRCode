# Glossary

The words this codebase uses for its concepts. Use them in code, comments, commits and reviews.

## Domain

**Content type**: what a QR code holds, such as a website, WiFi network, contact card or crypto payment. Each one is an entry in the Content type module (`js/payloads.js`) that owns its form fields and defaults, its `build` function, its history label and file name, and, for some types, how a bulk line maps to its fields. App code never switches on the content type; it calls the module.

**Fields**: the values typed into a content type's form. The module checks them (`sanitizeFields`) before every build: only known fields, checkboxes as booleans, choices from the field's own options, text capped at 4,000 characters.

**Payload**: the exact text encoded into the code, such as `WIFI:T:WPA;S:Home;P:secret;;`. A content type builds it from checked fields, so a crafted share link can't make it build from values its form could never produce.

**Secret field**: a field that goes into the code and share links but is never saved on the device (autosave or recent codes). Today only the WiFi password is secret.

**History label**: the short name a code gets in the recent codes list, such as "WiFi: Home".

**File name**: the download name without its extension, such as `wifi-home`. It never contains a secret like a WiFi password.

**Bulk line**: one line of a bulk list. A content type that supports bulk (website, text, email, phone) says which of its fields the line fills, so a bulk code is encoded exactly like the same code made in the form.

**Design**: everything about how a code looks: code and background colors, gradient, corner colors, dot style, corner frame and corner center styles, logo choice, frame, error correction and quiet zone. A design is plain JSON and is owned by the Design module (`js/design.js`). The app only ever holds a valid design.

**Catalogue**: the styles a design may use (dot styles, corner frames, corner centers, frames, built-in logo icons, error correction levels), each with its label. It lives in the Design module, and every id in it has a shape in `js/render.js` (checked by `tests/render-catalogue.test.js`).

**Limits**: the allowed range and default for each number in a design: quiet zone, logo size, gradient angle and frame text length. The controls, the sanitiser and the renderer all read them from the Design module.

**Named change**: a change a person makes in one click that touches several parts of a design: a template (one-click style), a color preset, a frame label chip, or setting or removing a logo. Each is a function in the Design module.

**Margin (quiet zone)**: the empty border around the code, as a share of the image's width on each side (4% by default), so it looks the same for any link. It never gets thinner than 1 dot (module), or 2 for frames with a border right around the code, so phones can still scan it; at 0 a warning shows. In images every module is the same whole number of pixels, which can move the border by up to a quarter pixel per dot; the preview picks a pixel width where it is exact. Margins saved on the device in dots by older versions are converted once.

**Template**: a one-click style. It replaces the look but keeps the person's logo, frame text, error correction and quiet zone.

**Preset**: a one-click color choice. It sets code and background colors, turns the gradient on for two-color presets and recolors a frame that is already on.

**Logo choice**: the part of a design that names a logo: a built-in icon or an uploaded image (as a data URL). It is saved with the design.

**Logo image**: the loaded image for a logo choice, with its aspect ratio and its outline. If the design asks for the background to be removed, it is the cleaned-up picture. An uploaded logo with a see-through background (its own, or removed) is trimmed to its visible pixels, so it is centred by what you see rather than by empty margins in the file. It exists only while the page runs and is never saved; the app passes it to `renderOptions`.

**Logo background**: what surrounds an uploaded logo: transparent, solid (one color all along its edges) or neither. The Logo image module (`js/logo.js`) finds it. A solid background can be removed: every pixel connected to the edges that is close to that color becomes transparent, and the outline is softened. A light solid background is removed as soon as the logo is added; a dark or colored one is kept until the person turns the switch on, since it may be part of the logo.

**Logo outline**: a small grid of where a logo has visible pixels. When the dots behind the logo "Hug logo", only modules within 0.3 of a module of the outline are cleared, so dots wrap around a round or transparent logo and show between the lines of a wordmark. Without an outline it falls back to clearing a box. A logo with a see-through background (its own, or removed) is never left in a white box when it is added or its background is removed: those switch "White box" to "Hug logo".

**Payment app**: one of the apps the Payment content type can link to (PayPal, Venmo, Cash App, Revolut, Wise, Monzo) or "Other payment link". A static code can only hold a link, so it opens the payment page and the payer confirms there. Only links to the chosen app's own domains are accepted.

**Effective error correction**: the level actually used to encode. It is High whenever there is a logo, because the logo hides part of the code; otherwise it is the level the person chose.

**Portable design**: a design as it goes into a share link: an uploaded logo is left out (it stays on the device) but the logo size is kept.

**Quiet zone**: the empty margin around the code, in modules. Scanners need it to find the code.

**Corner frame / corner center**: the outer ring and inner square of each of the three finder patterns (called `eyeFrame` and `eyeBall` in code).

**Frame**: the optional label around the code, such as "SCAN ME" below it or a button-shaped label.

**Output size**: how big a download is, owned by the Output size module (`js/output.js`). In pixel mode it is the exact image width in pixels; in print mode it is a printed width in cm or inches plus a DPI, and the pixel width follows. Codes are square, so one number sets the width; a frame label makes the image taller. The DPI is written into PNG, JPG and PDF files and print-mode SVGs get physical width and height, so print and design apps place them at the right size. It is saved on the device but is not part of a design or a share link.

**Test scan**: decoding the rendered preview in the browser with jsQR and comparing the result with the payload.

## Architecture

These follow the deep-module vocabulary. Avoid "component", "service", "API" and "boundary".

**Module**: anything with an interface and an implementation, from a function to a file.

**Interface**: everything a caller must know to use a module correctly, including its invariants and error modes.

**Seam**: where a module's interface lives; a place where behaviour can change without editing the callers.

**Depth**: how much behaviour sits behind how small an interface.
