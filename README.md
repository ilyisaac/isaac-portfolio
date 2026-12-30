# Isaac Ugburo | Engineering Portfolio

A plain HTML, CSS and JavaScript website with its own admin page. There is nothing to install or build.

- **The site:** `index.html`, built from the content file `data/content.js`.
- **The admin:** `/admin` (or `admin.html`). Add and edit projects, ventures, skills, experience, certificates and education, with pictures, then press **Publish**.

## Put it online (once)

1. **Create the repository.** On GitHub choose New repository, name it `isaac-portfolio`, leave it empty (no README), and create it. Then upload this project to it (see "Upload to GitHub" below).
2. **Deploy on Vercel.** At vercel.com choose Add New, then Project, import `isaac-portfolio`, keep the defaults (Framework Preset: Other, no build command) and press Deploy.
3. **Connect the admin** (about 3 minutes, once per device). Open `https://YOUR-SITE.vercel.app/admin`:
   1. On GitHub open Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token.
   2. Under Repository access choose **Only select repositories** and pick `isaac-portfolio`.
   3. Under Permissions, Repository permissions, set **Contents** to **Read and write**.
   4. Generate the token, copy it, paste it into the admin and press Connect. It is stored in that browser only.

## Day to day

Open `/admin`, edit, press **Publish**. Everything goes to GitHub in one commit (your content, new pictures, and removed pictures are deleted) and Vercel updates the site about a minute later.

- Your edits save as a **draft in the browser** while you type. **View site** shows the draft with a banner; visitors still see the live version.
- **Download backup** saves your content as a file and **Import** loads one back.
- If the site was published from another device after you started a draft, Publish stops and asks before replacing those changes.
- Anyone can open `/admin`, but without your token they cannot publish. Keep the token private; you can delete it on GitHub at any time.

## Edit in VS Code

Open the folder in VS Code, install the Live Server extension (VS Code suggests it), right-click `index.html` and choose Open with Live Server.

Content lives in `data/content.js`, pictures you add through the admin are in `assets/uploads/`. If you also edit in VS Code, pull (Sync Changes) before you start so you have what the admin published.

## Upload to GitHub

With the empty repository created, in a terminal inside this folder:

```
git init -b main
git add .
git commit -m "Portfolio with admin"
git remote add origin https://github.com/ilyisaac/isaac-portfolio.git
git push -u origin main
```

(If the folder already has a `.git` folder, skip `git init`.) GitHub Desktop works too.

## Folder map

```
index.html            the page shell
admin.html            the editor (served at /admin)
data/content.js       all your content (the admin rewrites this file on Publish)
js/config.js          which GitHub repository the admin publishes to
js/github.js          saves to GitHub in one commit
js/render.js          builds the site from data/content.js
js/admin.js           the editor
js/store.js           keeps the draft in your browser
js/main.js            light and dark theme toggle
css/style.css         site styling and colours
css/admin.css         admin styling
assets/images/        your portrait
assets/uploads/       pictures added through the admin (created on first publish)
vercel.json           makes /admin work and keeps the admin out of search results
```

If you named the repository something else, change it in `js/config.js` or type it into the Repository box when you connect.
