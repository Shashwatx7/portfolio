# shashwatx.dev

My portfolio, live at [shashwatx.dev](https://shashwatx.dev). I'm a student at IIT Roorkee learning Go, Docker and Kubernetes, and writing guides about them.

## Pages

- `index.html`: projects, writing, services, about and contact
- `writing.html`: my technical writing portfolio
- `writing/`: the articles

Plain HTML, CSS and JavaScript with no build step. Fonts load from Google Fonts. Hosted on GitHub Pages.

## Activity music box

`tools/activity` is a small Go program that saves my public GitHub contributions and solved Codeforces problems to `activity.json`. A GitHub Actions workflow runs it once a day, and `script.js` punches the numbers into a paper tape that plays as music.

## Add an article

1. Copy a file in `writing/` and change the title, description, `canonical` and `og:url` links, date and text.
2. Add it to the list in `writing.html` and `index.html`.

## Run locally

```bash
git clone https://github.com/Shashwatx7/portfolio.git
```

Then open `index.html` in your browser.
