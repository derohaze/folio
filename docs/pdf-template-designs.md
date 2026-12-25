# PDF template designs

## Design

The catalog in `src/templates/templateCatalog.ts` supplies names, palettes, icons and typography to the library, creation dialog and PDF renderer. Existing `mhd` and `plain` documents retain their page layouts and gain small heading icons. Modern designs use vector cover artwork, section icons, colored table headers, alternating rows and page furniture. The cover artwork stays outside the title area. Subsequent level-one headings start a new page in modern designs. Modern designs use bundled IBM Plex Sans Arabic and Amiri fonts. Documents remain editable and can switch designs in template settings.

The new designs are Tidal Waves, Aurora, Blueprint, Terra Arch, Editorial Folio, Pulse, Orbit, Studio Grid, Horizon and Prism. Their cover artwork is drawn locally. Section icons use the free Hugeicons stroke paths. No logo is included in the sample data. The license is included in `public/licenses/hugeicons-MIT.txt`. The existing report template still supports an uploaded logo.

## Review and verification

- The library must display the same PDF output as the renderer. The preview generation script calls the shared Typst source and rasterizes every page.
- Switching designs must update default colors and fonts while retaining explicitly customized values where possible.
- Page art must stay outside the content area and section icons must remain readable in print.
- Existing template IDs must remain valid in stored documents.
- Template previews ship as local assets. Regenerate them with `npm run templates:previews` after changing the designs. The script requires Typst and Python with PyMuPDF.

## References

- [Olin College typography guidelines](https://www.olin.edu/sites/default/files/2023-11/Olin_BrandingGuidelines.pdf) informed the use of type size and weight for hierarchy.
- [Hugeicons licensing](https://hugeicons.com/docs/faqs/license-questions) describes the free MIT-licensed icon set.
- [Amiri font source](https://github.com/google/fonts/tree/main/ofl/amiri) and [IBM Plex Sans Arabic font source](https://github.com/google/fonts/tree/main/ofl/ibmplexsansarabic) provide the bundled fonts and their licenses.
- [Typst image documentation](https://typst.app/docs/reference/visualize/image/) describes embedding SVG bytes.


