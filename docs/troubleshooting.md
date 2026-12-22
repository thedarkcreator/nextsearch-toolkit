# Troubleshooting

| Symptom | What to check |
| --- | --- |
| npm returns `E404` | Check the [registry listing](https://www.npmjs.com/package/nextsearch-toolkit). If the version is unpublished, use the [local tarball](../README.md#install). |
| TypeScript cannot resolve an import | Use ESM imports and Node.js 22 or newer. Import the auditor from `nextsearch-toolkit/audit`. For a repo checkout, build the library before running the demo. |
| Canonicals point to localhost | Set `SITE_URL` before the production build. Regenerate static output after changing it. |
| A project-path deployment loses links or assets | Include the project path in `SITE_URL` when building the demo. For your own app, construct URLs from your Next.js base path. |
| Audit cannot find streamed metadata | Audit the full response body with `--streamed-metadata`. For canonical warnings, inspect the document head. |
| JSON-LD passes validation but a search engine reports an issue | Validate your vocabulary and rich-result requirements with the relevant search engine tooling. The toolkit checks document shape. |
| A sitemap contains duplicate or cross-origin entries | Remove duplicate normalized URLs and use a separate sitemap for each origin. |
| A generated file is too large | Split a sitemap into multiple files and publish a sitemap index. For robots.txt, remove redundant directives. |
| robots.txt is served below a project path | Crawlers look for robots.txt at the origin root. A repository-path demo still serves the example file, but it does not control crawling for that host. |

For a CLI failure, rerun with a minimal input file. Exit `1` means a validation or audit finding failed the command. Exit `2` means the arguments, input, or generator configuration were invalid.
