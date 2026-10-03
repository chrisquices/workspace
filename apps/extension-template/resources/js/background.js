chrome.sidePanel
  .setPanelBehavior({openPanelOnActionClick: true})
  .catch(function (error) {
    console.error('Esverse could not enable the side panel:', error)
  })

chrome.runtime.onInstalled.addListener(() => {
  console.info('Esverse installed')
})
