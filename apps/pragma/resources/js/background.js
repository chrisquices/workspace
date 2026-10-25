chrome.sidePanel
  .setPanelBehavior({openPanelOnActionClick: true})
  .catch(function (error) {
    console.error('Extension could not enable the side panel:', error)
  })

chrome.runtime.onInstalled.addListener(function () {
  console.info('Extension installed')
})
