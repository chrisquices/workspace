#include "commands.hpp"
#include <iterator>
#include <algorithm>
#include <cctype>
#include <cmath>
#include <map>
#include <set>
#include <sstream>
#include <stdexcept>

namespace hearsay {
namespace {
using Phrases = vector<string>;

// EDIT HERE. Group, command ID, key chord or exact menu path, then spoken examples.
// Every example is embedded at build time. App-specific bindings share the same index.
Definition keys(string group, string id, string chord, Phrases words) {
    return {{Kind::Shortcut, id, group, chord, {}}, std::move(words)};
}
Definition menu(string group, string id, string path, Phrases words) {
    return {{Kind::Menu, id, group, path, {}}, std::move(words)};
}
Definition simple(Kind kind, string group, string id, string value, Phrases words) {
    return {{kind, id, group, value, {}}, std::move(words)};
}

// App aliases are matched as complete names. No guessed bundle IDs for unknown apps.
struct App { string group, bundle, name; vector<string> aliases; };
const vector<App> apps{
    {"safari", "com.apple.Safari", "Safari", {"apple safari"}},
    {"safari", "com.apple.SafariTechnologyPreview", "Safari Technology Preview", {}},
    {"chrome", "com.google.Chrome", "Google Chrome", {"chrome", "chrome browser", "google chrome browser"}},
    {"chromium", "org.chromium.Chromium", "Chromium", {"chromium browser", "chrome yum", "chrome ium"}},
    {"brave", "com.brave.Browser", "Brave Browser", {"brave"}},
    {"edge", "com.microsoft.edgemac", "Microsoft Edge", {"edge"}},
    {"firefox", "org.mozilla.firefox", "Firefox", {"mozilla firefox", "firefox browser"}},
    {"arc", "company.thebrowser.Browser", "Arc", {"arc browser"}},
    {"finder", "com.apple.finder", "Finder", {}},
    {"terminal", "com.apple.Terminal", "Terminal", {"apple terminal"}},
    {"iterm", "com.googlecode.iterm2", "iTerm", {"iterm2", "i term", "i term two"}},
    {"ghostty", "com.mitchellh.ghostty", "Ghostty", {"ghost tea"}},
    {"warp", "dev.warp.Warp-Stable", "Warp", {}},
    {"vscode", "com.microsoft.VSCode", "Visual Studio Code", {"vs code", "vscode"}},
    {"cursor", "com.todesktop.230313mzl4w4u92", "Cursor", {}},
    {"phpstorm", "com.jetbrains.PhpStorm", "PhpStorm", {"php storm"}},
    {"xcode", "com.apple.dt.Xcode", "Xcode", {"x code"}},
    {"messages", "com.apple.MobileSMS", "Messages", {"imessage"}},
    {"mail", "com.apple.mail", "Mail", {"apple mail"}},
    {"notes", "com.apple.Notes", "Notes", {"apple notes"}},
    {"calendar", "com.apple.iCal", "Calendar", {"apple calendar"}},
    {"slack", "com.tinyspeck.slackmacgap", "Slack", {}},
    {"discord", "com.hnc.Discord", "Discord", {}},
    {"whatsapp", "net.whatsapp.WhatsApp", "WhatsApp", {"whats app"}},
    {"spotify", "com.spotify.client", "Spotify", {}},
    {"music", "com.apple.Music", "Music", {"apple music"}},
    {"quicktime", "com.apple.QuickTimePlayerX", "QuickTime Player", {"quicktime", "quick time"}},
    {"preview", "com.apple.Preview", "Preview", {}},
    {"settings", "com.apple.systempreferences", "System Settings", {"system preferences", "mac settings"}},
    {"activity", "com.apple.ActivityMonitor", "Activity Monitor", {"activity manager", "task manager"}},
    {"calculator", "com.apple.calculator", "Calculator", {}},
    {"textedit", "com.apple.TextEdit", "TextEdit", {"text edit"}},
    {"photos", "com.apple.Photos", "Photos", {}},
    {"reminders", "com.apple.reminders", "Reminders", {}},
    {"maps", "com.apple.Maps", "Maps", {}},
    {"facetime", "com.apple.FaceTime", "FaceTime", {"face time"}},
    {"appstore", "com.apple.AppStore", "App Store", {"mac app store"}},
    {"utilities", "com.apple.DiskUtility", "Disk Utility", {}},
    {"utilities", "com.apple.Console", "Console", {}},
    {"utilities", "com.apple.keychainaccess", "Keychain Access", {}},
    {"utilities", "com.apple.FontBook", "Font Book", {}},
    {"utilities", "com.apple.screenshot.launcher", "Screenshot", {}},
    {"utilities", "com.apple.Automator", "Automator", {}},
    {"utilities", "com.apple.shortcuts", "Shortcuts", {}}
};

// Website aliases. Add a lowercase spoken name and a host or host/path here.
// An explicit browser or "website" resolves ambiguous names as websites.
const std::map<string,string> sites{
    // Search and reference
    {"google","google.com"}, {"bing","bing.com"}, {"duckduckgo","duckduckgo.com"},
    {"duck duck go","duckduckgo.com"}, {"wikipedia","en.wikipedia.org"}, {"reddit","reddit.com"},
    {"google maps","maps.google.com"}, {"google translate","translate.google.com"}, {"translate","translate.google.com"},
    {"yahoo","yahoo.com"}, {"weather","weather.com"}, {"internet archive","archive.org"},
    // Video, music and social
    {"youtube","youtube.com"}, {"you tube","youtube.com"}, {"youtube music","music.youtube.com"},
    {"youtube studio","studio.youtube.com"}, {"tiktok","tiktok.com"}, {"tik tok","tiktok.com"},
    {"instagram","instagram.com"}, {"facebook","facebook.com"}, {"twitter","x.com"}, {"x","x.com"},
    {"threads","threads.com"}, {"bluesky","bsky.app"}, {"linkedin","linkedin.com"},
    {"pinterest","pinterest.com"}, {"twitch","twitch.tv"}, {"vimeo","vimeo.com"},
    {"spotify","open.spotify.com"}, {"soundcloud","soundcloud.com"}, {"apple music","music.apple.com"},
    {"netflix","netflix.com"}, {"hulu","hulu.com"}, {"disney plus","disneyplus.com"},
    {"prime video","primevideo.com"}, {"crunchyroll","crunchyroll.com"}, {"hbo max","hbomax.com"},
    // Communication and work
    {"gmail","mail.google.com"}, {"google mail","mail.google.com"}, {"outlook","outlook.live.com"},
    {"icloud","icloud.com"}, {"google drive","drive.google.com"}, {"drive","drive.google.com"},
    {"google docs","docs.google.com"}, {"google sheets","sheets.google.com"}, {"google slides","slides.google.com"},
    {"google calendar","calendar.google.com"}, {"google photos","photos.google.com"}, {"google meet","meet.google.com"},
    {"discord","discord.com/app"}, {"whatsapp","web.whatsapp.com"}, {"whatsapp web","web.whatsapp.com"},
    {"slack","app.slack.com"}, {"telegram","web.telegram.org"}, {"zoom","zoom.us"},
    {"teams","teams.microsoft.com"}, {"dropbox","dropbox.com"}, {"notion","notion.so"}, {"figma","figma.com"},
    {"canva","canva.com"}, {"trello","trello.com"}, {"linear","linear.app"}, {"jira","jira.atlassian.com"},
    // Development and AI
    {"github","github.com"}, {"git hub","github.com"}, {"gitlab","gitlab.com"}, {"bitbucket","bitbucket.org"},
    {"stack overflow","stackoverflow.com"}, {"stackoverflow","stackoverflow.com"}, {"npm","npmjs.com"},
    {"hacker news","news.ycombinator.com"}, {"mdn","developer.mozilla.org"}, {"apple developer","developer.apple.com"},
    {"docker hub","hub.docker.com"}, {"vercel","vercel.com"}, {"cloudflare","dash.cloudflare.com"},
    {"openai","openai.com"}, {"open ai","openai.com"}, {"chatgpt","chatgpt.com"}, {"chat gpt","chatgpt.com"},
    {"claude","claude.ai"}, {"gemini","gemini.google.com"}, {"perplexity","perplexity.ai"},
    {"hugging face","huggingface.co"}, {"openrouter","openrouter.ai"}, {"open router","openrouter.ai"},
    // Shopping, travel and news
    {"amazon","amazon.com"}, {"ebay","ebay.com"}, {"etsy","etsy.com"}, {"apple","apple.com"},
    {"best buy","bestbuy.com"}, {"walmart","walmart.com"}, {"airbnb","airbnb.com"},
    {"google flights","google.com/travel/flights"}, {"booking","booking.com"}, {"bbc","bbc.com"},
    {"cnn","cnn.com"}, {"the verge","theverge.com"}, {"new york times","nytimes.com"}
};
bool browser(const string& group) {
    return group=="chrome" || group=="chromium" || group=="brave" || group=="edge" ||
           group=="safari" || group=="firefox" || group=="arc";
}
const App* namedApp(const string& name) {
    for (const auto& app : apps)
        if (normalize(app.name)==name || std::find(app.aliases.begin(),app.aliases.end(),name)!=app.aliases.end())
            return &app;
    return nullptr;
}
} // namespace

string appGroup(const string& bundle) {
    for (const auto& app : apps) if (bundle==app.bundle) return app.group;
    return {};
}
string browserName(const string& bundle) {
    for (const auto& app : apps) if (bundle==app.bundle && browser(app.group)) return app.name;
    return {};
}
string appBundle(const string& name) {
    if (auto app=namedApp(normalize(name))) return app->bundle;
    return {};
}

// Short examples of prior speech for Whisper. Keep this brief. Listing the
// whole catalog dilutes the hints for easily confused words like "tab".
const std::string_view whisperCommandContext =
    " Mac commands: Open a new tab. Press Tab. Brave, Terminal, Safari, Google Chrome, Spotlight. Chromium.";

// Decoding hints, never command aliases. Include easily confused ordinary
// words so a stronger command vocabulary does not force every utterance to match.
const vector<string> zipformerHints{
    "tab", "new tab", "open tab", "press tab", "open a new tab", "close tab",
    "brave", "open brave", "brave browser", "terminal", "safari", "spotlight",
    "chromium", "google chrome", "finder", "browser", "open safari", "open chromium",
    "enter dictation", "scroll down", "scroll up", "auto scroll", "auto scroll down",
    "stop scrolling", "new window", "press", "close", "stop", "command", "shift",
    "settings", "activity monitor", "desktop", "quit", "youtube", "github", "tiktok",
    "firefox", "open", "safari browser", "breathe", "tap", "no", "never", "not"
};

static vector<Definition> buildCatalog() {
    // The same intent can have different IDs and shortcuts in each app.
    const Phrases newTab{"tab","new tab","open a new tab","open tab","another tab",
                         "create tab","add a tab","newtab","open more tabs","bring up a fresh tab"};
    auto newWindow=[](const string& context) {
        return Phrases{"new window","open a new window","open window","another window",
                       "create window","new "+context+" window"};
    };
    const Phrases restoreTab{"restore tab","reopen closed tab","bring back that tab",
                             "undo closing the tab","restore last closed tab"};
    vector<Definition> catalog{
        // Session and contextual actions.
        simple(Kind::Stop,"control","control.stop","",{"stop","cancel","abort","stop it","quit it"}),
        simple(Kind::Stop,"control","scroll.stop","scroll",{"stop scrolling","stop auto scroll","cancel scrolling","end auto scroll","stop auto scrolling"}),
        simple(Kind::Pause,"control","control.pause","",{"pause","hold on","pause scrolling","pause auto scroll","pause the scroll"}),
        simple(Kind::Resume,"control","control.resume","",{"resume","continue","resume scrolling","keep scrolling","continue scrolling"}),
        simple(Kind::Reverse,"control","scroll.reverse","",{"reverse","reverse direction","scroll the other way","change direction","reverse scrolling"}),
        simple(Kind::Speed,"control","scroll.faster","faster",{"faster","speed up","scroll faster","go faster","a little faster"}),
        simple(Kind::Speed,"control","scroll.slower","slower",{"slower","slow down","scroll slower","go slower","a little slower"}),
        simple(Kind::Repeat,"control","history.repeat","",{"again","do that again","repeat that","number more","one more time"}),
        simple(Kind::Undo,"control","history.undo","",{"undo that","take that back","reverse that","undo last action","undo what you did"}),
        simple(Kind::Restore,"control","history.restore","",{"put it back","restore it","put that back","back to where it was","restore previous value"}),
        simple(Kind::Extend,"control","scroll.extend","",{"add time","extend the scroll","add more time","extend by","keep scrolling for"}),
        simple(Kind::OpenApp,"applications","app.browser","@default",{"browser","open browser","default browser","launch the browser","open default browser"}),
        simple(Kind::OpenSite,"websites","website.open","",{"open website","visit website","go to website","show website","launch website"}),
        simple(Kind::Type,"keyboard","keyboard.type","",{"type text","type this text","type out text","enter some text","type these words"}),
        simple(Kind::Search,"search","search","",{"search for query","look up query","search the web for query","google query","find query online"}),
        keys("keyboard","keyboard.press","",{"press key","hit key","press the key","push key","press keyboard shortcut"}),
        keys("chromium-family","tab.number","",{"switch to tab number","go to tab number","tab number","select tab number","jump to tab number"}),
        // macOS defaults: support.apple.com/en-us/102650
        keys("system","system.spotlight","cmd+space",{"spotlight","open spotlight","show spotlight","launch spotlight","spotlight search"}),
        keys("system","system.lock","ctrl+cmd+q",{"lock screen","lock my mac","lock the computer","lock this mac","lock my screen"}),
        menu("system","system.restart","Apple/Restart…",{"restart my mac","restart the computer","reboot my mac","restart my macbook","restart my computer"}),
        menu("system","system.shutdown","Apple/Shut Down…",{"shut down my mac","shut down the computer","power off my mac","turn off the macbook","shut down my computer"}),
        menu("system","system.sleep","Apple/Sleep",{"sleep my mac","put the mac to sleep","sleep the computer","put my macbook to sleep","put my computer to sleep"}),
        keys("desktops","desktop.left","ctrl+left",{"previous desktop","desktop left","switch to the desktop on the left","move one space left","go to the previous desktop"}),
        keys("desktops","desktop.right","ctrl+right",{"next desktop","desktop right","switch to the desktop on the right","move one space right","go to the next desktop"}),
        keys("desktops","desktop.overview","ctrl+up",{"mission control","show all windows","open mission control","show desktops","show spaces"}),
        keys("desktops","desktop.app","ctrl+down",{"app expose","show application windows","show app windows","current app windows","show windows for this app"}),
        keys("windows","window.next","cmd+grave",{"next window","cycle windows","switch windows","other window","next app window"}),
        keys("windows","window.minimize","cmd+m",{"minimize window","minimize this","minimize","minimize this window","send window to dock"}),
        keys("windows","window.fullscreen","ctrl+cmd+f",{"full screen","toggle fullscreen","enter full screen","exit full screen","toggle full screen"}),
        simple(Kind::Window,"windows","window.zoom","zoom",{"maximize window","zoom window","maximize this window","fill screen","maximize"}),
        simple(Kind::Window,"windows","window.close","close",{"close window","close the window","close this window","close current window","dismiss window"}),
        keys("applications","app.settings","cmd+,",{"open settings","app settings","preferences","open preferences","settings","show settings","open browser settings"}),
        keys("applications","app.hide","cmd+h",{"hide app","hide this","hide this app","hide window","hide application"}),
        keys("applications","app.hideOthers","cmd+alt+h",{"hide other apps","hide everything else","hide others","hide the other windows","hide all other apps"}),
        keys("applications","app.previous","cmd+tab",{"previous app","switch apps","switch back","last application","go back to the last app"}),
        keys("applications","app.quit","cmd+q",{"quit app","quit this app","quit current application","quit this","exit this app"}),
        keys("files","file.open","cmd+o",{"open file","open a file","file picker","choose a file","open document"}),
        keys("files","file.save","cmd+s",{"save","save file","save this","save changes","save document"}),
        keys("files","file.print","cmd+p",{"print","print this","open print dialog","print page","print document"}),
        keys("screenshots","capture.screen","cmd+shift+3",{"take a screenshot","capture screen","screenshot","screenshot the whole screen","take screenshot"}),
        keys("screenshots","capture.selection","cmd+shift+4",{"capture selection","screenshot selection","screenshot part of the screen","select screenshot area","take a partial screenshot"}),
        keys("screenshots","capture.toolbar","cmd+shift+5",{"screenshot toolbar","open screenshot controls","show capture options","screenshot options","open screen recording controls"}),
        // Editing and clipboard
        keys("clipboard","clipboard.copy","cmd+c",{"copy","copy that","copy selection","copy this","copy selected text"}),
        keys("clipboard","clipboard.cut","cmd+x",{"cut","cut that","cut selection","cut this","cut selected text"}),
        keys("clipboard","clipboard.paste","cmd+v",{"paste","paste it","paste here","paste clipboard","paste that"}),
        keys("clipboard","clipboard.plain","alt+shift+cmd+v",{"paste plain text","paste without formatting","paste and match style","paste as text","paste unformatted"}),
        keys("editing","edit.undo","cmd+z",{"undo","undo edit","undo last change","undo typing","revert last edit"}),
        keys("editing","edit.redo","cmd+shift+z",{"redo","redo that","redo typing","redo last change","redo edit"}),
        keys("editing","edit.selectAll","cmd+a",{"select all","select everything","highlight everything","select all text","highlight all"}),
        keys("editing","edit.previousWord","alt+shift+left",{"select previous word","select the previous word","highlight last word","select word left","select last word"}),
        keys("editing","edit.nextWord","alt+shift+right",{"select next word","select the next word","highlight next word","select word right","select following word"}),
        keys("editing","edit.lineStart","cmd+left",{"start of line","go to line start","beginning of line","go to the start of the line","move to line start"}),
        keys("editing","edit.lineEnd","cmd+right",{"end of line","go to line end","end of this line","go to the end of the line","move to line end"}),
        keys("editing","edit.deleteWord","alt+delete",{"delete word","delete previous word","erase last word","delete last word","remove previous word"}),
        keys("editing","edit.delete","delete",{"delete","delete that","backspace","erase selection","delete selection"}),
        keys("editing","edit.bold","cmd+b",{"bold","make bold","bold this","toggle bold","bold selection"}),
        keys("editing","edit.italic","cmd+i",{"italic","italicize","toggle italics","make italic","italicize selection"}),
        keys("editing","edit.underline","cmd+u",{"underline","underline that","toggle underline","underline selection","underline this"}),
        keys("navigation","nav.find","cmd+f",{"find","find text","find in page","search this page","open find"}),
        keys("navigation","nav.next","cmd+g",{"find next","next result","next match","next occurrence","go to next result"}),
        keys("navigation","nav.previous","cmd+shift+g",{"find previous","previous result","previous match","previous occurrence","go to previous result"}),
        keys("navigation","nav.pageDown","pagedown",{"page down","one page down","scroll a page down","next page down","down a page"}),
        keys("navigation","nav.pageUp","pageup",{"page up","one page up","scroll a page up","previous page up","up a page"}),
        keys("navigation","nav.top","home",{"scroll to top","top of page","go to top","scroll all the way up","go to the top"}),
        keys("navigation","nav.bottom","end",{"scroll to bottom","bottom of page","go to bottom","scroll all the way down","go to the bottom"}),
        keys("keyboard","keyboard.escape","escape",{"escape","press escape","hit escape","escape key","press esc"}),
        keys("keyboard","keyboard.return","return",{"enter","press enter","hit return","return key","press return"}),
        simple(Kind::Click,"mouse","mouse.click","left",{"click","left click","click here","click there","single click"}),
        simple(Kind::Click,"mouse","mouse.double","double",{"double click","click twice","double click here","double click there","double tap"}),
        simple(Kind::Click,"mouse","mouse.right","right",{"right click","right click here","right click there","context menu","secondary click"}),
        simple(Kind::Media,"media","media.play","play",{"play pause","toggle playback","pause music","play music","play or pause"}),
        simple(Kind::Media,"media","media.next","next",{"next song","skip song","next track","skip track","skip this song"}),
        simple(Kind::Media,"media","media.previous","previous",{"previous song","last track","previous track","go back a song","last song"}),
        simple(Kind::Media,"media","volume.up","louder",{"volume up","turn it up","turn the volume up","increase volume","louder"}),
        simple(Kind::Media,"media","volume.down","quieter",{"volume down","turn it down","turn the volume down","lower volume","quieter"}),
        simple(Kind::Media,"media","volume.mute","mute",{"mute","mute sound","mute audio","mute volume","mute the speakers"}),
        simple(Kind::Media,"media","volume.unmute","unmute",{"unmute","unmute sound","unmute audio","restore sound","unmute the speakers"}),
        simple(Kind::Media,"system","brightness.up","brighter",{"brightness up","brighter","increase brightness","brighten screen","make the screen brighter"}),
        simple(Kind::Media,"system","brightness.down","dimmer",{"brightness down","dimmer","decrease brightness","dim screen","make the screen darker"}),
        // Browser shortcuts common to the standard tabbed Mac browsers.
        keys("browser","tab.new","cmd+t",newTab),
        simple(Kind::Window,"browser","tab.closeAll","close",{"close all tabs","close every tab","close all the tabs","close all my tabs","dismiss every tab"}),
        keys("browser","tab.close","cmd+w",{"close tab","close this tab","close the tab","close current tab","dismiss tab"}),
        keys("browser","tab.restore","cmd+shift+t",restoreTab),
        keys("browser","browser.window","cmd+n",newWindow("browser")),
        keys("browser","browser.private","cmd+shift+n",{"incognito","private browsing","new private window","incognito window","open private window"}),
        keys("browser","browser.address","cmd+l",{"address bar","focus address bar","go to address bar","select url","select address"}),
        keys("browser","browser.reload","cmd+r",{"reload","refresh","reload page","refresh this page","reload tab"}),
        keys("browser","browser.back","cmd+[",{"back","go back","previous page","navigate back","back one page","go back to the previous page","back to the last page"}),
        keys("browser","browser.forward","cmd+]",{"forward","go forward","next page","navigate forward","forward one page"}),
        keys("browser","browser.bookmark","cmd+d",{"bookmark","bookmark this","add bookmark","bookmark page","save bookmark"}),
        keys("browser","browser.zoomIn","cmd+=",{"zoom in","make page bigger","increase zoom","enlarge page","zoom closer"}),
        keys("browser","browser.zoomOut","cmd+-",{"zoom out","make page smaller","decrease zoom","shrink page","zoom away"}),
        keys("browser","browser.zoomReset","cmd+0",{"reset zoom","actual size","normal zoom","zoom to actual size","reset page size"}),
        keys("browser","tab.next","ctrl+tab",{"next tab","move to next tab","switch tabs","tab right","switch to the next tab"}),
        keys("browser","tab.previous","ctrl+shift+tab",{"previous tab","tab left","go back a tab","switch to previous tab","move to the previous tab"}),
        // Chromium family, with explicit app routes for browser settings below.
        keys("chromium-family","browser.downloads","cmd+shift+j",{"downloads","show downloads","open downloads","download history","downloads page"}),
        keys("chromium-family","browser.history","cmd+y",{"history","browser history","show history","open history","browsing history"}),
        keys("chromium-family","browser.bookmarks","cmd+alt+b",{"bookmarks","show bookmarks","open bookmarks","bookmark manager","manage bookmarks"}),
        keys("chromium-family","browser.bookmarksBar","cmd+shift+b",{"bookmarks bar","toggle bookmarks bar","show bookmarks bar","hide bookmarks bar","favorites bar"}),
        keys("chromium-family","browser.hardReload","cmd+shift+r",{"hard refresh","force refresh","reload without cache","hard reload","refresh without cache"}),
        keys("chromium-family","browser.devtools","cmd+alt+i",{"developer tools","open dev tools","toggle devtools","show developer tools","inspect page"}),
        keys("chromium-family","browser.console","cmd+alt+j",{"javascript console","browser console","open console","show console","developer console"}),
        keys("chromium-family","browser.source","cmd+alt+u",{"page source","show source","view page source","source code","view source"}),
        keys("chromium-family","tab.last","cmd+9",{"last tab","rightmost tab","switch to last tab","go to the last tab","furthest right tab"}),
        keys("chromium-family","browser.home","cmd+shift+h",{"home page","open home page","go to homepage","show home page","go home"}),
        keys("chromium-family","browser.profiles","cmd+shift+m",{"switch profile","change browser profile","show profiles","open profile menu","switch accounts"}),
        keys("chromium-family","browser.bookmarkAll","cmd+shift+d",{"bookmark all tabs","save all tabs","bookmark these tabs","save tabs to bookmarks","bookmark every tab"}),
        menu("brave","brave.tor","File/New Private Window with Tor",{"new tor window","open tor window","private window with tor","open private window with tor","start tor browsing"}),
        keys("edge","edge.read","cmd+shift+u",{"read aloud","stop reading aloud","toggle read aloud","read this page aloud","start reading aloud"}),
        // Safari, Firefox and Arc use their own menus or bindings.
        menu("safari","browser.history","History/Show All History",{"history","browser history","show history","open history","browsing history"}),
        menu("safari","browser.downloads","View/Show Downloads",{"downloads","show downloads","open downloads","download history","downloads list"}),
        menu("safari","browser.bookmarks","Bookmarks/Show Bookmarks",{"bookmarks","show bookmarks","open bookmarks","bookmarks list","view bookmarks"}),
        menu("safari","safari.reader","View/Show Reader",{"reader","reader view","show reader","reading mode","open reader"}),
        menu("safari","safari.hideReader","View/Hide Reader",{"hide reader","exit reader","close reader","leave reading mode","turn off reader"}),
        menu("safari","safari.overview","View/Show Tab Overview",{"tab overview","show tabs","show all tabs","view all tabs","see open tabs"}),
        keys("firefox","browser.private","cmd+shift+p",{"incognito","private browsing","new private window","incognito window","open private window"}),
        menu("firefox","browser.history","History/Show All History",{"history","browser history","show history","open history","browsing history"}),
        menu("arc","arc.sidebar","View/Show Sidebar",{"show sidebar","open sidebar","expand sidebar","show side bar","view sidebar"}),
        // Finder
        keys("finder","finder.window","cmd+n",newWindow("finder")),
        keys("finder","finder.tab","cmd+t",newTab),
        keys("finder","finder.newFolder","cmd+shift+n",{"new folder","create folder","make a folder","add folder","create a new folder"}),
        keys("finder","finder.group","ctrl+cmd+n",{"new folder with selection","group selected files","put selection in folder","group into folder","make folder from selection"}),
        keys("finder","finder.path","cmd+shift+g",{"go to folder","go to path","open path","enter folder path","jump to folder"}),
        keys("finder","finder.parent","cmd+up",{"parent folder","go up a folder","up one folder","go to enclosing folder","enclosing folder"}),
        keys("finder","finder.open","cmd+down",{"open selection","open it","open selected item","open that","open selected file"}),
        keys("finder","finder.duplicate","cmd+d",{"duplicate","duplicate selection","duplicate file","make a copy","duplicate this"}),
        keys("finder","finder.info","cmd+i",{"get info","file info","show info","item details","show file information"}),
        keys("finder","finder.rename","return",{"rename","rename file","rename this","rename selection","edit file name"}),
        keys("finder","finder.preview","space",{"quick look","preview selection","preview file","preview this","show preview"}),
        keys("finder","finder.trash","cmd+delete",{"move to trash","trash selection","trash this file","delete selected files","send to trash"}),
        keys("finder","finder.downloads","cmd+alt+l",{"downloads","downloads folder","open downloads","go to downloads","show downloads"}),
        keys("finder","finder.documents","cmd+shift+o",{"documents","documents folder","open documents","go to documents","show documents"}),
        keys("finder","finder.apps","cmd+shift+a",{"applications","applications folder","open applications","go to applications","show applications"}),
        keys("finder","finder.desktop","cmd+shift+d",{"desktop","desktop folder","open desktop","go to desktop","show desktop folder"}),
        keys("finder","finder.home","cmd+shift+h",{"home folder","go home","open home","my home folder","go to home folder"}),
        keys("finder","finder.utilities","cmd+shift+u",{"utilities","utilities folder","open utilities","go to utilities","show utilities"}),
        keys("finder","finder.airdrop","cmd+shift+r",{"airdrop","open airdrop","show airdrop","open air drop","go to airdrop"}),
        keys("finder","finder.hidden","cmd+shift+.",{"show hidden files","toggle hidden files","hide hidden files","hidden files","show invisible files"}),
        keys("finder","finder.icons","cmd+1",{"icon view","show as icons","view as icons","switch to icons","show icons"}),
        keys("finder","finder.list","cmd+2",{"list view","show as list","view as list","switch to list","show list"}),
        keys("finder","finder.columns","cmd+3",{"column view","show as columns","view as columns","switch to columns","show columns"}),
        keys("finder","finder.gallery","cmd+4",{"gallery view","show as gallery","view as gallery","switch to gallery","show gallery"}),
        // Terminal, iTerm and Warp
        keys("terminals","terminal.tab","cmd+t",newTab),
        keys("terminals","terminal.window","cmd+n",newWindow("terminal")),
        keys("terminals","terminal.close","cmd+w",{"close tab","close terminal tab","close this tab","close the tab","close current tab"}),
        keys("terminal","terminal.clear","cmd+k",{"clear","clear terminal","clear screen","clear scrollback","clear the terminal"}),
        keys("terminal","terminal.next","ctrl+tab",{"next tab","switch tabs","next terminal tab","tab right","move to next tab"}),
        keys("terminal","terminal.previous","ctrl+shift+tab",{"previous tab","go back a tab","previous terminal tab","tab left","move to previous tab"}),
        keys("terminal","terminal.split","cmd+d",{"split window","split pane","split terminal","split this window","split view"}),
        keys("terminal","terminal.unsplit","cmd+shift+d",{"close split","remove split","close split pane","unsplit terminal","unsplit window"}),
        keys("terminal","terminal.overview","cmd+shift+backslash",{"tab overview","show all tabs","overview tabs","show terminal tabs","toggle tab overview"}),
        keys("terminal","terminal.command","cmd+shift+n",{"new command","open command dialog","run command dialog","new terminal command","show new command"}),
        keys("terminal","terminal.inspect","cmd+i",{"inspector","terminal inspector","open inspector","show inspector","toggle inspector"}),
        keys("terminal","terminal.cancel","ctrl+c",{"interrupt process","stop terminal command","cancel process","stop current process","interrupt terminal"}),
        keys("terminal","terminal.begin","ctrl+a",{"start of line","go to line start","beginning of line","start of command","move to line start"}),
        keys("terminal","terminal.end","ctrl+e",{"end of line","go to line end","end of this line","end of command","move to line end"}),
        keys("terminal","terminal.erase","ctrl+u",{"clear line","delete line","clear command","erase line","clear command line"}),
        keys("terminal","terminal.remote","cmd+shift+k",{"remote connection","new remote connection","open remote connection","connect to server","show remote connections"}),
        keys("terminal","terminal.pasteEscaped","ctrl+cmd+v",{"paste escaped","paste escaped text","paste with escapes","paste escaped clipboard","escape and paste"}),
        menu("iterm","iterm.split","Shell/Split Vertically with Current Profile",{"split right","vertical split","split pane","split vertically","split terminal"}),
        menu("iterm","iterm.splitDown","Shell/Split Horizontally with Current Profile",{"split down","horizontal split","split below","split horizontally","new pane below"}),
        keys("warp","warp.split","cmd+d",{"split right","vertical split","split pane","split vertically","split terminal"}),
        keys("warp","warp.splitDown","cmd+shift+d",{"split down","horizontal split","split below","split horizontally","new pane below"}),
        keys("warp","warp.restore","cmd+shift+t",restoreTab),
        // Development tools. App-specific menu actions check their enabled state.
        keys("code","code.palette","cmd+shift+p",{"command palette","show commands","open command palette","all commands","show command palette"}),
        keys("code","code.terminal","ctrl+grave",{"integrated terminal","toggle terminal","show terminal panel","toggle integrated terminal","open terminal panel"}),
        keys("code","code.quick","cmd+p",{"quick open","go to file","find file","open file by name","search files"}),
        keys("code","code.line","ctrl+g",{"go to line","jump to line","find line","line number","go to line number"}),
        keys("code","code.problems","cmd+shift+m",{"problems","show problems","open problems","problems panel","show errors"}),
        keys("code","code.symbol","cmd+shift+o",{"go to symbol","find symbol","search symbols","open symbol","jump to symbol"}),
        keys("code","code.comment","cmd+/",{"comment line","toggle comment","comment this","comment out","uncomment line"}),
        keys("code","code.new","cmd+n",{"new file","create file","new document","untitled file","empty file"}),
        menu("phpstorm","phpstorm.action","Help/Find Action…",{"find action","search actions","open find action","look up action","find an action"}),
        menu("phpstorm","phpstorm.search","Navigate/Search Everywhere",{"search everywhere","global search","find anything","search project","open search everywhere"}),
        menu("phpstorm","phpstorm.file","Navigate/File…",{"go to file","find file","quick open","open file by name","search files"}),
        menu("phpstorm","phpstorm.format","Code/Reformat Code",{"format code","reformat","format file","reformat code","format this file"}),
        menu("phpstorm","phpstorm.terminal","View/Tool Windows/Terminal",{"integrated terminal","terminal panel","show terminal","toggle terminal","open terminal panel"}),
        menu("xcode","xcode.quick","File/Open Quickly…",{"open quickly","quick open","find file","open file by name","go to file"}),
        menu("xcode","xcode.build","Product/Build",{"build","build project","build target","compile project","build app"}),
        // Productivity, communication and media
        keys("notes","notes.new","cmd+n",{"new note","create note","start note","add a note","make a note"}),
        keys("notes","notes.folder","cmd+shift+n",{"new folder","new notes folder","add folder","make folder","create notes folder"}),
        keys("notes","notes.checklist","cmd+shift+l",{"checklist","make checklist","start checklist","toggle checklist","add checklist"}),
        keys("notes","notes.check","cmd+shift+u",{"check item","mark item","toggle check","uncheck item","mark as done"}),
        menu("mail","mail.compose","File/New Message",{"compose","new email","compose email","new message","write an email"}),
        menu("mail","mail.reply","Message/Reply",{"reply","reply to email","reply to message","write reply","answer email"}),
        menu("messages","messages.new","File/New Message",{"new message","compose","start a conversation","write a message","new conversation"}),
        menu("calendar","calendar.today","View/Go to Today",{"today","go to today","show today","jump to today","back to today"}),
        menu("calendar","calendar.new","File/New Event",{"new event","create event","add an event","create calendar event","add appointment"}),
        keys("slack","slack.search","cmd+k",{"quick switcher","search slack","jump to channel","switch channels","find conversation"}),
        keys("slack","slack.compose","cmd+n",{"new message","compose","message someone","start conversation","new direct message"}),
        keys("slack","slack.status","cmd+shift+y",{"set status","update status","change my status","edit status","change status"}),
        menu("whatsapp","whatsapp.chat","File/New Chat",{"new chat","start chat","compose","new conversation","start a conversation"}),
        menu("discord","discord.search","Edit/Find",{"find message","search messages","find in channel","search this channel","find text"}),
        keys("spotify","spotify.search","cmd+k",{"search spotify","search music","find song","open search","search tracks"}),
        keys("spotify","spotify.shuffle","alt+s",{"shuffle","shuffle songs","shuffle music","toggle shuffle","shuffle tracks"}),
        keys("spotify","spotify.repeat","alt+r",{"repeat song","toggle repeat","cycle repeat","repeat track","repeat mode"}),
        keys("spotify","spotify.library","alt+shift+0",{"library","show library","my library","open library","go to library"}),
        menu("music","music.next","Controls/Next",{"next song","skip song","next track","skip track","skip this song"}),
        menu("music","music.previous","Controls/Previous",{"previous song","last track","previous track","go back a song","last song"}),
        menu("quicktime","quicktime.record","File/New Screen Recording",{"screen recording","new screen recording","open screen recorder","show screen recording","record screen"}),
        keys("preview","preview.next","alt+down",{"next page","page forward","go to next page","one page forward","forward a page"}),
        keys("preview","preview.previous","alt+up",{"previous page","go back a page","page back","go to previous page","back one page"}),
        keys("preview","preview.fit","cmd+alt+9",{"fit images","zoom all to fit","fit all","fit to window","fit all images"}),
        keys("preview","preview.actual","cmd+alt+0",{"actual size","actual image size","reset zoom","original size","normal size"}),
        keys("preview","preview.background","cmd+shift+k",{"remove background","remove image background","delete background","cut out background","erase background"})
    };
    // The model sees actual application and site names. The caller must
    // still supply the corresponding entity before a binding can run.
    for (const auto& app:apps) {
        auto name=normalize(app.name);
        auto bare=(name=="screenshot" ? "open the screenshot app" : name);
        catalog.push_back(simple(Kind::OpenApp,"applications","app.open",app.name,
            {bare,"open "+name,"launch "+name,"switch to "+name,"start "+name}));
        catalog.push_back(simple(Kind::QuitApp,"applications","app.quitNamed",app.name,
            {"quit "+name,"close "+name,"exit "+name,"quit the "+name+" app","close my "+name}));
    }
    for (const auto& [name,host]:sites) {
        string site=namedApp(name)?name+" website":name;
        catalog.push_back(simple(Kind::OpenSite,"websites","website.open","https://"+host,
            {"open "+site,"visit "+site,"go to "+site,"show "+site,"open the "+site}));
    }
    for (string direction:{"up","down","left","right"}) {
        catalog.push_back(simple(Kind::Scroll,"scrolling","scroll."+direction,direction,
            {"scroll "+direction,"move "+direction,"scroll further "+direction,"scroll a little "+direction,"scroll the page "+direction}));
    }
    // Same words and intent, different key bindings. Keep overrides beside
    // the catalog so the matcher and commands-list always agree.
    auto bind=[&](const string& group,const string& id,const string& chord) {
        auto base=std::find_if(catalog.begin(),catalog.end(),[&](const Definition& d){return d.action.id==id;});
        if (base==catalog.end()) throw std::logic_error("Unknown command override: "+id);
        catalog.push_back(keys(group,id,chord,base->phrases));
    };
    bind("chromium-family","tab.next","cmd+alt+right");
    bind("chromium-family","tab.previous","cmd+alt+left");
    bind("chromium-family","clipboard.plain","cmd+shift+v");
    bind("edge","browser.downloads","cmd+alt+l");
    bind("edge","browser.devtools","f12");
    bind("edge","tab.next","cmd+pagedown");
    bind("edge","tab.previous","cmd+pageup");
    bind("terminal","nav.top","cmd+home");
    bind("terminal","nav.bottom","cmd+end");
    bind("terminal","nav.pageUp","cmd+pageup");
    bind("terminal","nav.pageDown","cmd+pagedown");
    bind("finder","tab.close","cmd+w");
    bind("preview","tab.next","ctrl+tab");
    bind("preview","tab.previous","ctrl+shift+tab");
    return catalog;
}

const vector<Definition>& definitions() {
    static const auto catalog=buildCatalog();
    return catalog;
}

namespace {
string lower(string input) {
    for (char& c : input) if (c >= 'A' && c <= 'Z') c += 'a'-'A';
    return input;
}
string strip(string s) {
    auto a = s.find_first_not_of(" \t\n\r");
    if (a == string::npos) return {};
    return s.substr(a, s.find_last_not_of(" \t\n\r")-a+1);
}
vector<string> words(const string& s) {
    std::istringstream in(s);
    return {std::istream_iterator<string>(in), std::istream_iterator<string>()};
}
string join(const vector<string>& parts, size_t from, size_t end) {
    string result;
    for (size_t i=from; i<end; ++i) {
        if (!result.empty()) result += " ";
        result += parts[i];
    }
    return result;
}
bool among(const string& word, std::initializer_list<std::string_view> matches) {
    return std::find(matches.begin(),matches.end(),word)!=matches.end();
}
bool takePrefix(string& text, std::initializer_list<std::string_view> options) {
    for (auto option : options) if (text.starts_with(option)) {
        text.erase(0,option.size());
        return true;
    }
    return false;
}
int number(const string& s) {
    static const vector<string> units{"zero","one","two","three","four","five","six","seven","eight","nine",
        "ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"};
    static const vector<string> tens{"","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"};
    if (s=="a" || s=="an") return 1;
    if (s.empty()) return 0;
    if (s.size() <= 8 && s.find_first_not_of("0123456789")==string::npos) return std::stoi(s);
    auto i=std::find(units.begin(),units.end(),s);
    if (i!=units.end()) return int(i-units.begin());
    auto split=s.find(' ');
    auto t=std::find(tens.begin()+2,tens.end(),s.substr(0,split));
    if (t==tens.end()) return 0;
    if (split==string::npos) return int(t-tens.begin())*10;
    i=std::find(units.begin()+1,units.begin()+10,s.substr(split+1));
    return i==units.begin()+10 ? 0 : int(t-tens.begin())*10 + int(i-units.begin());
}
double duration(double value,const string& unit) {
    if (among(unit,{"second","seconds","sec","secs"})) return value;
    if (among(unit,{"minute","minutes","min","mins"})) return value*60;
    if (among(unit,{"hour","hours"})) return value*3600;
    return 0;
}

string chord(const string& request) {
    auto parts=words(request);
    if (parts.empty()) return {};
    if (parts.size()>1 && parts.back()=="key") parts.pop_back();
    string out;
    for (size_t i=0; i<parts.size(); ++i) {
        string key=parts[i];
        if (key=="command") key="cmd";
        if (key=="control") key="ctrl";
        if (key=="option") key="alt";
        if (key=="plus" && i+1<parts.size()) continue;
        if (key=="page" && i+1<parts.size()) key+=parts[++i];
        if (key=="space" && i+1<parts.size() && parts[i+1]=="bar") ++i;
        if (key=="spacebar") key="space";
        if (key=="enter") key="return";
        if (key=="esc") key="escape";
        if (key=="backspace") key="delete";
        if (key=="comma") key=",";
        if (key=="period") key=".";
        if (key=="slash") key="/";
        if (key=="minus") key="-";
        if (key=="plus" || key=="equals") key="=";
        if (key=="arrow" && i+1<parts.size()) key=parts[++i];
        if (i+1<parts.size() && parts[i+1]=="arrow") ++i;
        if (i+1<parts.size()) {
            if (!among(key,{"cmd","ctrl","shift","alt"}) || out.find(key+"+")!=string::npos) return {};
            out+=key+"+";
        } else {
            if (key.size()!=1 && !among(key,{"return","escape","delete","space","tab","pageup","pagedown",
                "home","end","left","right","up","down","grave","backslash","forwarddelete",
                "f1","f2","f3","f4","f5","f6","f7","f8","f9","f10","f11","f12"})) return {};
            out+=key;
        }
    }
    return out;
}

// App bindings are resolved before inference. More specific bindings replace
// a general binding with the same ID, without changing the language model.
vector<size_t> bindings(const string& app) {
    static const std::set<string> common{
        "control","applications","windows","desktops","system","files","screenshots","websites",
        "clipboard","keyboard","navigation","mouse","media","editing","search","scrolling"
    };
    static const std::map<string,vector<string>> families{
        {"safari",{"browser"}},{"firefox",{"browser"}},{"arc",{"browser"}},
        {"chrome",{"browser","chromium-family"}},{"chromium",{"browser","chromium-family"}},
        {"edge",{"browser","chromium-family"}},{"brave",{"browser","chromium-family"}},
        {"terminal",{"terminals"}},{"iterm",{"terminals"}},{"warp",{"terminals"}},{"ghostty",{"terminals"}},
        {"vscode",{"code"}},{"cursor",{"code"}}
    };
    const auto& catalog=definitions();
    vector<size_t> result;
    auto include=[&](const string& scope) {
        for (size_t i=0;i<catalog.size();++i) {
            auto& a=catalog[i].action;
            if (scope.empty()) {
                if (!common.contains(a.group)) continue;
            } else {
                if (scope!=a.group) continue;
                std::erase_if(result,[&](size_t j){return catalog[j].action.id==a.id;});
            }
            result.push_back(i);
        }
    };
    include({});
    if (auto family=families.find(app); family!=families.end())
        for (auto& scope:family->second) include(scope);
    if (!app.empty()) include(app);
    std::reverse(result.begin(),result.end());
    return result;
}

// These fields supply concrete values only. They never return an Action.
// Select the intent with the models even for a one-word or verbatim request.
struct Arguments {
    string query, target, url, keys, text, engine;
    const App* named=nullptr;
    const App* destination=nullptr;
    int count=1, position=0;
    bool counted=false, continuous=false, bareChrome=false;
    double seconds=0, speed=1;
};

bool hostName(const string& host) {
    if (host.empty() || host.size()>253 || host.find('.')==string::npos || host.back()=='.') return false;
    size_t start=0;
    while (start<host.size()) {
        auto end=host.find('.',start);
        auto label=host.substr(start,end-start);
        if (label.empty() || label.size()>63 || label.front()=='-' || label.back()=='-' ||
            label.find_first_not_of("abcdefghijklmnopqrstuvwxyz0123456789-")!=string::npos) return false;
        if (end==string::npos) return label.size()>=2 && label.find_first_not_of("abcdefghijklmnopqrstuvwxyz")==string::npos;
        start=end+1;
    }
    return false;
}

// Keep paths, search terms and text-to-type verbatim. An argument may itself
// contain a command, a number, punctuation or a negation.
bool payload(const string& raw, Arguments& args) {
    auto key=lower(raw);
    size_t offset=key.starts_with("please ")?7:0;
    auto capture=[&](const string& prefix,const string& placeholder) {
        if (key.compare(offset,prefix.size(),prefix)!=0) return false;
        args.text=strip(raw.substr(offset+prefix.size()));
        args.query=normalize(prefix+placeholder);
        return true;
    };
    if (capture("type ","text")) return true;
    for (string engine:{"google","youtube","wikipedia","github","duckduckgo","the web",""}) {
        auto prefix=engine.empty() ? "search for " : "search "+engine+" for ";
        if (capture(prefix,"query")) {
            args.engine=engine.empty() || engine=="the web" ? "google" : engine;
            args.query="search for query";
            return true;
        }
    }
    if (!namedApp(args.query) && !sites.contains(args.query) && !args.query.ends_with(" settings") &&
        capture("google ","query")) {
        args.engine="google";
        return true;
    }
    return false;
}

void destination(Arguments& args) {
    auto& q=args.query;
    if (q.ends_with(" there too")) {
        q.resize(q.size()-10);
        args.target="@previous";
    } else if (auto pos=q.rfind(" in ");pos!=string::npos) {
        string name=q.substr(pos+4);
        takePrefix(name,{"the "});
        if (name=="browser" || name=="my browser") args.target="@browser";
        else if (name=="default browser" || name=="my default browser") args.target="@default";
        else {
            args.destination=namedApp(name);
            if (!args.destination) return;
            args.target=args.destination->name;
        }
        q.resize(pos);
    }
}

void entities(const string& raw,Arguments& args) {
    auto& q=args.query;
    auto address=words(raw);
    for (auto part:address) {
        if (!part.empty() && among(part.substr(part.size()-1),{".",",","!","?"})) part.pop_back();
        auto host=lower(part);
        bool scheme=takePrefix(host,{"https://","http://"});
        host=host.substr(0,host.find_first_of("/?#"));
        if (!hostName(host)) continue;
        auto phrase=normalize(part);
        if (phrase.empty() || !q.ends_with(" "+phrase)) continue;
        args.url=scheme ? part : "https://"+part;
        q.replace(q.size()-phrase.size(),phrase.size(),"website");
        return;
    }

    // A named destination can also be inside the phrase ("new Finder
    // window", "open Brave settings"). Keep only the operation in the query.
    if (args.target.empty()) {
        for (string suffix:{" window"," tab"," settings"}) {
            if (!q.ends_with(suffix)) continue;
            auto head=q.substr(0,q.size()-suffix.size());
            for (size_t i=0;i<head.size();) {
                if (auto app=namedApp(head.substr(i))) {
                    args.destination=app;
                    args.target=app->name;
                    q=strip(head.substr(0,i)+suffix.substr(1));
                    return;
                }
                auto space=head.find(' ',i);
                if (space==string::npos) break;
                i=space+1;
            }
        }
    }

    bool siteOnly=!args.target.empty() || q.ends_with(" website") || q.find("website ")!=string::npos;
    bool appSuffix=q.ends_with(" app");
    if (appSuffix) q.resize(q.size()-4);
    if (q.ends_with(" website")) q.resize(q.size()-8);
    for (size_t i=0;i<q.size();) {
        auto name=q.substr(i);
        if (!siteOnly) {
            if (auto app=namedApp(name)) {
                args.named=app;
                args.bareChrome=(q=="chrome" || q=="chrome chrome");
                if (args.bareChrome) q.clear();
                else q.resize(i);
                q+=normalize(app->name);
                if (appSuffix) q+=" app";
                return;
            }
        }
        if (auto site=sites.find(name);site!=sites.end()) {
            args.url="https://"+site->second;
            if (namedApp(name)) q+=" website";
            return;
        }
        auto space=q.find(' ',i);
        if (space==string::npos) break;
        i=space+1;
    }
    if (appSuffix) q+=" app";
}

// A count, an ordinal, and a duration are different data. Keep them out of
// similarity decisions so "five tabs" can never turn into "all tabs".
bool quantities(Arguments& args,bool keyboard) {
    auto tokens=words(args.query);
    vector<string> remaining;
    bool scroll=false;
    int directions=0;
    for (auto& t:tokens) {
        if (among(t,{"scroll","scrolling","autoscroll"})) scroll=true;
        if (among(t,{"up","down","left","right"})) ++directions;
    }
    if (scroll && directions>1) return false;
    scroll=scroll && directions==1;
    for (size_t i=0;i<tokens.size();++i) {
        auto word=tokens[i];
        if ((word=="twice" || word=="thrice") && tokens.front()!="click") {
            if (args.counted) return false;
            args.count=word=="twice"?2:3;
            args.counted=true;
            continue;
        }
        if (scroll) {
            if (word=="autoscroll") { args.continuous=true; word="scroll"; }
            if (among(word,{"automatically","auto","continuously","keep","nonstop","forever","start"})) {
                args.continuous=true;
                continue;
            }
            if (among(word,{"fast","quickly","slow","slowly"})) {
                args.speed=(word=="fast" || word=="quickly") ? 2 : .45;
                continue;
            }
        }
        int n=number(word);
        if (i+1<tokens.size() && n>=20 && n%10==0) {
            if (auto compound=number(word+" "+tokens[i+1])) { n=compound; ++i; }
        }
        if (n && i+1<tokens.size()) {
            auto seconds=duration(n,tokens[i+1]);
            if (seconds>0) {
                if (args.seconds>0) return false;
                args.seconds=seconds;
                if (!remaining.empty() && remaining.back()=="for") remaining.pop_back();
                if (!scroll) remaining.push_back("time");
                ++i;
                continue;
            }
        }
        bool repeat=i+1<tokens.size() && among(tokens[i+1],{"time","times"});
        // "one page" and "move one space" carry no multiplicity. Keep the
        // wording for BGE. A digit in a chord is a key, not a repetition.
        if ((keyboard && !repeat) || (n==1 && !repeat && i+1<tokens.size()) ||
            word=="a" || word=="an" || (!n && word!="zero" && !std::isdigit((unsigned char)word[0]))) {
            remaining.push_back(word);
            continue;
        }
        if (args.counted || args.position || n<1 || n>100) return false;
        if (i+1==tokens.size()) {
            args.position=n;
            remaining.push_back("number");
            continue;
        }
        if (repeat) ++i;
        else {
            if (tokens[i+1]=="more" && i+2<tokens.size()) ++i;
            if (tokens[i+1]=="more") remaining.push_back("number");
        }
        args.counted=true;
        args.count=n;
    }
    if (scroll && std::find(remaining.begin(),remaining.end(),"for")!=remaining.end()) return false;
    // Repetition can appear before or after the object ("five tabs", "tabs five times").
    if (args.counted && !keyboard && !remaining.empty()) {
        auto& noun=remaining.back();
        if (noun.size()>3 && noun.ends_with("s") && !noun.ends_with("ss")) noun.pop_back();
    }
    args.query=join(remaining,0,remaining.size());
    return !args.query.empty();
}

bool extract(const string& raw,Arguments& args) {
    if (payload(raw,args)) return !args.text.empty();
    destination(args);
    // An explicit keystroke takes a key name, even if it is also a site alias (X).
    auto verb=args.query.substr(0,args.query.find(' '));
    bool keyboard=among(verb,{"press","hit","push"});
    if (!keyboard) entities(raw,args);
    if (!args.url.empty()) return true;
    for (size_t i=1;i<raw.size();++i) {
        if (!std::isdigit((unsigned char)raw[i])) continue;
        // Normalization must not turn a negative or fractional count into a positive integer.
        if (raw[i-1]=='-' || raw[i-1]=='.' || raw[i-1]=='/' ||
            (i>=2 && raw[i-1]==',' && std::isdigit((unsigned char)raw[i-2]))) return false;
    }
    if (!args.named && !quantities(args,keyboard)) return false;
    if (keyboard) {
        if (args.query.size()<=verb.size()) return false;
        auto key=args.query.substr(verb.size()+1);
        takePrefix(key,{"the "});
        if (among(key,{"enter","return","escape","esc"})) return true;
        args.keys=chord(key);
        if (args.keys.empty()) return false;
        args.query=verb+" key";
    }
    return !args.query.empty();
}

// Validate the selected plan. A missing argument or an unsupported modifier
// invalidates it rather than silently executing a different command.
bool applyArguments(Action& action,const Arguments& args,bool (*installed)(const string&)) {
    if (action.kind==Kind::OpenApp && action.id=="app.open") {
        if (!args.named || action.value!=args.named->name) return false;
        if (args.bareChrome && !installed(action.value) && installed("Chromium"))
            action.value="Chromium";
    }
    if (action.kind==Kind::QuitApp && (!args.named || action.value!=args.named->name)) return false;
    if (action.id=="app.quit" && args.named) return false;
    if (action.kind==Kind::OpenSite) {
        if (args.url.empty() || (args.destination && !browser(args.destination->group))) return false;
        action.value=args.url;
        action.target=args.target;
    } else if (!args.target.empty()) {
        if (!args.destination || action.kind!=Kind::Shortcut) return false;
        action.target=args.target;
    }
    if (action.kind==Kind::Type || action.kind==Kind::Search) {
        if (args.text.empty() || (action.kind==Kind::Search && args.engine.empty()) ||
            (action.kind==Kind::Type && !args.engine.empty())) return false;
        action.value=args.text;
        if (!args.engine.empty()) {
            action.target=args.engine;
            action.id+="."+args.engine;
        }
    } else if (!args.text.empty()) return false;
    if (action.id=="keyboard.press") {
        if (args.keys.empty()) return false;
        action.value=args.keys;
    } else if (!args.keys.empty()) return false;
    if (action.id=="tab.number") {
        if (!args.position || args.position>8) return false;
        action.value="cmd+"+std::to_string(args.position);
    } else if (args.position) return false;
    if (action.kind==Kind::Scroll) {
        action.speed=args.speed;
        action.continuous=args.continuous || args.seconds>0;
        action.seconds=args.seconds;
    } else if (action.kind==Kind::Extend) {
        if (!args.seconds) return false;
        action.seconds=args.seconds;
    } else if (args.seconds || args.speed!=1 || args.continuous) return false;
    if (args.counted) {
        if (action.kind!=Kind::Shortcut && action.kind!=Kind::Repeat &&
            !(action.kind==Kind::Scroll && !action.continuous)) return false;
        action.count=args.count;
    }
    return true;
}
} // namespace

string normalize(string text) {
    string cleaned;
    bool gap=false;
    for (size_t pos=0; (pos=text.find("’",pos))!=string::npos;) text.erase(pos,3);
    for (unsigned char c:lower(text)) {
        if (c=='\'') continue;
        if (std::isalnum(c)) {
            if (gap && !cleaned.empty()) cleaned+=" ";
            cleaned+=char(c);
            gap=false;
        } else gap=true;
    }
    auto parts=words(cleaned);
    std::erase_if(parts,[](const auto& w) {
        return among(w,{"fucking","fuckin","freaking","goddamn","damn","please","uh","um"});
    });
    auto out=join(parts,0,parts.size());
    takePrefix(out,{"can you ","could you ","would you "});
    return out;
}

Json Action::describe() const {
    Json result{{"command",id},{"group",group}};
    if (!value.empty()) result[kind==Kind::Shortcut ? "shortcut" : kind==Kind::Menu ? "menu" : "value"]=value;
    if (!target.empty()) result["target"]=target;
    if (count!=1) result["count"]=count;
    if (kind==Kind::Scroll) {
        result["speed"]=speed;
        result["continuous"]=continuous;
    }
    if (seconds>0) result["duration_ms"]=std::llround(seconds*1000);
    return result;
}

Json commandCatalog() {
    Json entries=Json::array(), applications=Json::array();
    for (const auto& def:definitions()) {
        auto data=def.action.describe();
        data["phrases"]=def.phrases;
        data["semantic"]=true;
        entries.push_back(std::move(data));
    }
    for (const auto& app:apps)
        applications.push_back({{"name",app.name},{"group",app.group},{"bundle",app.bundle},{"aliases",app.aliases}});
    return {{"commands",entries},{"applications",applications},{"websites",sites}};
}

std::optional<Action> commandBinding(const string& id,const string& bundle) {
    for (auto i:bindings(appGroup(bundle)))
        if (definitions()[i].action.id==id) return definitions()[i].action;
    return {};
}

Match matchCommand(const string& text,const string& bundle,Semantic& semantic,
                   bool (*installed)(const string&)) {
    Match match;
    const string raw=strip(text);
    match.normalized=normalize(raw);
    if (match.normalized.empty()) return match;
    Arguments args;
    args.query=match.normalized;
    bool valid=extract(raw,args);
    auto scope=args.destination ? args.destination->group : appGroup(bundle);
    auto candidates=bindings(scope);
    // Only allow the named app or website as a destination. Other intents
    // remain available, including those scoped to the foreground app.
    std::erase_if(candidates,[&](size_t i) {
        const auto& act=definitions()[i].action;
        if (act.id=="app.open" || act.kind==Kind::QuitApp)
            return !args.named || act.value!=args.named->name;
        if (act.kind==Kind::OpenSite && !act.value.empty()) return act.value!=args.url;
        return false;
    });
    semantic.select(match,args.query.empty()?match.normalized:args.query,candidates);
    if (!match.action) return match;
    auto reject=[&](const char* reason) {
        match.diagnostics["rejected"]=reason;
        match.action.reset();
    };
    auto& action=*match.action;
    if (args.text.empty()) {
        // Relevance alone cannot distinguish questions about an action
        // from requests, or authorize a larger scope than the user named.
        auto tokens=words(match.normalized);
        auto has=[&](std::initializer_list<std::string_view> values) {
            return std::any_of(tokens.begin(),tokens.end(),[&](const auto& word){return among(word,values);});
        };
        if (among(tokens.front(),{"i","we","they","you","he","she","is","are","was","does","did",
                                  "want","should","would","could","can","what","why","where","when","which","who"}) ||
            match.normalized.starts_with("do i ") || match.normalized.starts_with("next time ") ||
            has({"not","dont","never","no","cannot","cant","wont","wouldnt","shouldnt","how","if","unless",
                 "instead","except","then","already","later","tomorrow","yesterday","but"})) {
            reject("not a direct request");
            return match;
        }
        auto example=words(normalize(match.example));
        for (string modifier:{"and","or","without"}) {
            if (std::count(tokens.begin(),tokens.end(),modifier)>std::count(example.begin(),example.end(),modifier)) {
                reject("multiple or qualified actions");
                return match;
            }
        }
        if (args.query.find(" in ")!=string::npos && match.example.find(" in ")==string::npos &&
            !args.query.ends_with(" in this window") && !args.query.ends_with(" in the current window")) {
            reject("unknown destination");
            return match;
        }
        bool all=has({"all","every"});
        if ((action.id=="tab.closeAll" && (!all || has({"other","windows","selected","pinned","except"}))) ||
            ((all || has({"other","selected","last","pinned"})) &&
             (action.id=="tab.close" || action.id=="terminal.close" || action.id=="window.close"))) {
            reject("incompatible tab scope");
            return match;
        }
        if (has({"faster","fast","quickly"}) && has({"slower","slow","slowly"})) {
            reject("conflicting speeds");
            return match;
        }
    }
    if (!valid || !applyArguments(action,args,installed)) reject("incompatible command arguments");
    return match;
}
} // namespace hearsay
