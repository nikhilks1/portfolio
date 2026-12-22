# Nikhil K S — Network Engineer

A one-page portfolio with a downloadable CV and a small animated network diagram. The page is plain HTML, CSS and JavaScript. There’s no build step, database or email service to maintain.

## Preview a change

From the portfolio folder, run these commands with Node.js 22 or 24.

```powershell
node tools/check.cjs
node tools/check.cjs --serve
```

Open [the local preview](http://127.0.0.1:8080/). Save your edits and refresh the page. Press Ctrl+C in the terminal to stop the server.

The first command checks file paths, section links, script syntax, structured data and the two copies of the content policy. It then starts a temporary server, requests each public file, checks its contents and headers, and shuts down. It doesn’t open a browser or contact an external service.

The preview uses the same file list and reads the rules in `_headers`. It listens only on this computer. If a new file returns 404, check its spelling and add its path and content type to the `files` map in `tools/check.cjs`.

## Where to make edits

| Change | File |
| --- | --- |
| Headline, skills, experience, case studies and links | `index.html` |
| Colours, spacing, breakpoints and motion | `assets/portfolio.css` |
| Mobile menu, scroll percentage and email drafts | `assets/portfolio.js` |
| Network diagram and camera position | `assets/topology.js` |
| Static version of the diagram | `assets/topology-fallback.svg` |
| Link preview image | `og.png` (1200 × 630) |

**Replacing the CV.** Save the new PDF as `files/Nikhil_KS_NetworkEngineer.pdf`. If you rename it, update both `href` and `download` on the CV link and the preview file list. Open the downloaded copy before publishing.

**Changing the email address.** Update the visible address, its `mailto:` link, the form action and the Person data in `index.html`. The draft script reads the destination from the visible email link.

### If the email button seems to do nothing

“Open email draft” asks the visitor’s device to open its default mail app. A device without a mail handler can stay on the same page. After a valid submission, “Open in Gmail” appears below the button. Editing any field hides that link until the visitor prepares a fresh draft.

The visitor sends the message in their mail app. The portfolio doesn’t receive or save the form values. Choosing Gmail puts the draft in the compose URL, which can appear in browser history. Use dummy text for testing.

## Vercel deployment

The production address is [nikhilks.vercel.app](https://nikhilks.vercel.app/). The Vercel configuration runs `node tools/check.cjs --build` in a clean checkout. It copies only the public files into a fresh `dist` folder. Keep the response headers in `vercel.json` in sync with `_headers`.

## Before publishing

1. Review the PDF, page title, search description, social tags and Person data. They’re public too. The current metadata mentions the employer and location even though the About paragraph omits them.
2. If the domain changes, use the full HTTPS address of `og.png` in both `og:image` and `twitter:image`.
3. Publish only the files in the preview file list, preserving their paths. Keep this README, the tools folder, old CVs, private notes and credentials out of the public directory.
4. Enable HTTPS and redirect HTTP to HTTPS. Protect the hosting and domain accounts with two-factor authentication. Keep a copy of the last working release.
5. On a host that reads `_headers`, such as Cloudflare Pages for static assets, include it at the publish root. Otherwise enter the same rules in the host’s response-header settings. Check the actual response after deploying.

```powershell
# Replace the example address with the public site.
curl.exe -I https://example.com/
```

Look for all five headers in `_headers`. The HTML content policy restricts scripts, styles, fonts and images to this site and blocks background network requests. The server policy also prevents other pages from framing the portfolio. That part requires an HTTP header. The other headers limit referrer sharing, disable MIME sniffing, deny framing in older browsers and restrict access to device features.

If a change breaks the policy, check the blocked resource in the browser console. Keep scripts and styles in local files. When the policy changes, update both `index.html` and `_headers` and rerun the checks.

## Browser checks

| Window size in CSS pixels | What to look for |
| --- | --- |
| 320 × 568 and 390 × 844 | Open the menu, choose Contact and check that the address and all four profile links fit. The progress label should clear the footer. |
| 844 × 390 | Rotate the phone. The diagram belongs beside the headline. Scroll through every case study. |
| 768 × 1024 and 1024 × 768 | Rotate the tablet. Check the diagram, skill tags and both form columns. |
| 1366 × 768 and 1920 × 1080 | Tab through navigation and links. Zoom to 200% and check for clipped text or horizontal scrolling. |

Try widths just above and below 720 px, where navigation changes. On a small screen, Escape should close the menu and return focus to its button. Try a blank message, then a valid one containing an ampersand and a line break. Check the draft without sending it.

### When the diagram stays still

A static diagram is expected when reduced motion or a supported data-saving preference is on at page load. It also covers devices without WebGL. The animation pauses when the hero leaves the screen or the tab is hidden. Its drawing buffer is limited to three million pixels to keep high-density screens from doing unnecessary work.

Three.js r128 and both fonts live in `assets/vendor/`. Review the bundled version and its release notes before upgrading. The diagram expects the global `THREE` object. Check the animated and static versions after any library change.

Temporary Vercel deployment test.
