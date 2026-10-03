<?php

namespace App\Helpers;

use Illuminate\Support\Carbon;

class PersonHelper
{
    public static function formatPerson($person)
    {
        $uid = $person->uid;
        $fullName = $person->full_name;
        $emails = $person->emails;
        $phoneNumbers = $person->phone_numbers;
        $socials = $person->socials;
        $birthDate = $person->birth_date;
        $birthDateFormatted = $birthDate ? Carbon::parse($birthDate)->format('F j, Y') : null;
        $origin = $person->origin;
        $notes = $person->notes;
        $thumbUrl = FileHelper::getThumbUrl($uid);

        return [
            'uid' => $uid,
            'fullName' => $fullName,
            'emails' => $emails,
            'phoneNumbers' => $phoneNumbers,
            'socials' => $socials,
            'birthDate' => $birthDate,
            'birthDateFormatted' => $birthDateFormatted,
            'origin' => $origin,
            'notes' => $notes,
            'thumbUrl' => $thumbUrl,
        ];
    }
}
