<?php

namespace App\Enums;

enum Module: string
{
    case XAi = 'xai';
    case Bookmarks = 'bookmarks';
    case Contacts = 'contacts';
    case Downloads = 'downloads';
    case Drive = 'drive';
    case Index = 'index';
    case Keys = 'keys';
    case Music = 'music';
    case Notes = 'notes';
}
