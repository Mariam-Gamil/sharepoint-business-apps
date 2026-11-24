Closes #<issue>

## What changed
<Short summary>

## How to test (Dev test page, debug mode)
1. Run `gulp serve` in `/spfx` (set `SPFX_SERVE_TENANT_DOMAIN` first if not already set)
2. The browser opens https://<tenant>.sharepoint.com/sites/<dev-site>/SitePages/Test.aspx in debug mode. Allow the debug scripts.
3. Edit the page and add the `<WebPartName>` web part
4. Steps: ...
5. Expected result: ...

## Version
- Old: x.y.z.0
- New: x.y.z.0

## Manual list changes (Test/Prod)
- [ ] None
- [ ] Yes, list every list/column/permission change below:
  - ...

## Checklist
- [ ] Ship build passes (`gulp clean && gulp bundle --ship && gulp package-solution --ship`)
- [ ] Version bumped
- [ ] No SPFx / Node / React version changes
- [ ] No hardcoded URLs/IDs/secrets
- [ ] Spec in docs/business-cycles updated if rules changed
