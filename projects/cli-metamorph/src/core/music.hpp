#pragma once
#include "mm.hpp"

namespace mm {
inline const vector<string> roles = {
    "other","file_icon","other_icon","front_cover","back_cover","leaflet","media","lead_artist",
    "artist","conductor","band","composer","lyricist","recording_location","during_recording",
    "during_performance","screen_capture","coloured_fish","illustration","band_logo","publisher_logo"
};

struct MusicField {
    string path, key, frame, atom;
};
inline const vector<MusicField> musicFields = {
    {"music.title","TITLE","TIT2","\251nam"}, {"music.artist","ARTIST","TPE1","\251ART"},
    {"music.album","ALBUM","TALB","\251alb"}, {"music.album_artist","ALBUMARTIST","TPE2","aART"},
    {"music.genre","GENRE","TCON","\251gen"}, {"music.date","DATE","TDRC","\251day"},
    {"music.track_number","TRACKNUMBER","TRCK","trkn"}, {"music.disc_number","DISCNUMBER","TPOS","disk"},
    {"comments","COMMENT","COMM","\251cmt"}
};
}
