<?php

namespace App\Helpers;

use App\Models\Contact;
use Illuminate\Support\Carbon;

class ContactHelper
{
    public static function formatContact(Contact $contact): array
    {
        $uid = $contact->uid;
        $fullName = $contact->full_name;
        $emails = $contact->emails;
        $phoneNumbers = $contact->phone_numbers;
        $socials = $contact->socials;
        $birthDate = $contact->birth_date;
        $birthDateFormatted = $birthDate ? Carbon::parse($birthDate)->format('F j, Y') : null;
        $origin = $contact->origin;
        $notes = $contact->notes;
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
