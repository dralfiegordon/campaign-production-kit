# Release checks

## Automated

Seven builder tests pass locally on Python 3.9. JavaScript syntax is checked with Node. The tests exercise meaningful failure modes and do not certify every input or external service.

## Browser review

Reviewed the generated fictional example at 1280 × 720 and 390 × 844. Checked calendar navigation, asset dialogs, list view, search, review-status filtering and zoom controls. The narrow layout has no horizontal page overflow. Both browser export buttons downloaded files: JSON matched the example data and CSV contained its 12 assets plus the header. The copy button reported success, but clipboard contents were not independently verified. The README screenshot shows the actual desktop canvas.

## Limits

This is a static review workspace. No live sends, marketing-account integration, multi-user editing or client campaign outcomes have been tested or claimed. A successful build cannot verify brand rights, product claims, the truth of approvals, platform compliance or the effectiveness of a campaign. Images supplied by adopters are copied unchanged and should be checked for private metadata before sharing.
