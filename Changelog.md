# Changelog

## 3.0.0

### New Features

- Replace the Next.js website with the static catalog app: every page is prerendered and rebuilt by the daily DocSpace sync
- Keep the website's URLs, titles, descriptions, canonical links, hreflang and sitemap
- Show six template columns at full width and a start page of rows per format
- Open template pages in a new tab; fill PDF forms online with the editor config signed in the browser
- Serve the API for Desktop 9.0–9.4 and DocSpace 4.0 from a Lambda behind CloudFront; new templates reach them within 20 minutes of a sync

### Removed

- Country filter, sort control and per-tab counts
- The website's catalog API (`/api/forms`), which only the Next site called

## 2.0.0

### New Features

- Redesign the website with updated pages, components, and overall styling

## 1.13.0

### New Features

- Banner: "Back to school with ONLYOFFICE!"

## 1.12.0

### New Features

- Update onlyoffice-react-ui-kit to v1.33.1

## 1.11.1

### New Features

- Update onlyoffice-react-ui-kit to v1.32.1

## 1.11.0

### New Features

- Update onlyoffice-react-ui-kit to v1.32.0

## 1.10.0

### New Features

- Update onlyoffice-react-ui-kit to v1.31.0

## 1.9.0

### New Features

- Update dependencies and devDependencies
- Update onlyoffice-react-ui-kit to v1.29.0

## 1.8.0

### New Features

- Update onlyoffice-react-ui-kit to v1.27.0

## 1.7.0

### New Features

- Update dependencies, requests and components
- Update onlyoffice-react-ui-kit to v1.26.0
- Change form sorting from name to creation date
- Add "Popular Templates" block to category pages
- Remove Desktop Editors version (?desktop=true)

## 1.6.0

### New Features

- Update onlyoffice-react-ui-kit to v1.22.0
  - header → Products → ONLYOFFICE Docs: Correct links in the /en menu
    - /office-suite => /docs
    - /document-editor => /word-processor
    - /spreadsheet-editor => /sheets
- Update dependencies and devDependencies
- Remove .aspx extension from links

### Fixes

- Update file open protocol to include filename
- Fix props for components

## 1.5.0

### New Features

- Update onlyoffice-react-ui-kit to v1.21.0
  - advent-announce
    - Explore the latest AI updates in ONLYOFFICE
  - header
    - Products
      - ONLYOFFICE Docs: "Diagram Viewer" → "Diagram viewer"
      - Other products
        - Add "AI in ONLYOFFICE"
        - Remove "Online converters"
      - footer
        - Replace "AI assistant" → "Online converters"
        - Add "Book a demo"
    - Resources → Blog
      - "ONLYOFFICE Docs 9.1 released" → "ONLYOFFICE Docs 9.2 released"
      - "ONLYOFFICE DocSpace 3.5 released" → "ONLYOFFICE DocSpace 3.6 released"
    - Update text of the button "Login" → "Log in" (for English)
    - Update the "Download" and "Log in / Sign up" button styles on the mobile version
- Add Cookie banner

## 1.4.0

### New Features

- Update onlyoffice-react-ui-kit to v1.18.0

### Fixes

- Fix .env variables

## 1.3.0

### New Features

- Update onlyoffice-react-ui-kit to v1.12.0

## 1.2.0

### New Features

- Update onlyoffice-react-ui-kit to v1.11.0

## 1.1.0

### New Features

- Language selector
  - Replace flags with language names
- Update sitemap.xml
- Replace text "forms" with "templates" in category selector
- Update onlyoffice-react-ui-kit to v1.10.0

## 1.0.0

- Initial release
