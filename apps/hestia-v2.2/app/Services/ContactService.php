<?php

namespace App\Services;

use App\Helpers\ContactHelper;
use App\Helpers\DirectoryHelper;
use App\Helpers\FileHelper;
use App\Models\Contact;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class ContactService
{
    public static function isValidContactUid(string $contactUid): bool
    {
        return Contact::where('uid', $contactUid)->exists();
    }

    public static function getCategoryUidFromContact(string $contactUid): ?string
    {
        $contact = Contact::with('category')->where('uid', $contactUid)->first();

        return $contact?->category->uid;
    }

    public static function getContacts(string $categoryUid): array
    {
        $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

        return Contact::query()
            ->select('uid', 'full_name', 'emails', 'phone_numbers', 'socials', 'birth_date', 'origin', 'notes')
            ->where('category_id', $categoryId)
            ->get()
            ->map(function ($contact) {
                return ContactHelper::formatContact($contact);
            })
            ->values()
            ->toArray();
    }

    public static function getContact(string $contactUid): ?array
    {
        $contact = Contact::query()
            ->select('uid', 'full_name', 'emails', 'phone_numbers', 'socials', 'birth_date', 'origin', 'notes')
            ->where('uid', $contactUid)
            ->first();

        if (! $contact) {
            return null;
        }

        return ContactHelper::formatContact($contact);
    }

    public static function storeContact(string $categoryUid, string $fullName, ?array $emails = null, ?array $phoneNumbers = null, ?array $socials = null, ?string $birthDate = null, ?string $origin = null, ?string $notes = null, ?UploadedFile $photo = null): array
    {
        $uid = Str::uuid()->toString();

        try {
            if ($photo && $photo->getSize() > 0) {
                $systemDirectories = DirectoryHelper::getSystemDirectories();
                $thumbPath = $systemDirectories['THUMBS_DIR']."/$uid";
                FileHelper::generateImageThumbnail($photo->get(), $thumbPath);
            }

            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            Contact::create([
                'uid' => $uid,
                'category_id' => $categoryId,
                'full_name' => $fullName,
                'emails' => $emails,
                'phone_numbers' => $phoneNumbers,
                'socials' => $socials,
                'birth_date' => $birthDate,
                'origin' => $origin,
                'notes' => $notes,
            ]);

            return ['success' => true, 'message' => 'Contact created successfully'];
        } catch (Throwable $exception) {
            Log::channel('contacts')->error('Contact store failed', [
                'method' => 'storeContact()',
                'args' => compact('categoryUid', 'fullName', 'emails', 'phoneNumbers', 'socials', 'birthDate', 'origin', 'notes', 'photo'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to create contact'];
        }
    }

    public static function updateContact(string $contactUid, string $fullName, ?array $emails = null, ?array $phoneNumbers = null, ?array $socials = null, ?string $birthDate = null, ?string $origin = null, ?string $notes = null, ?UploadedFile $photo = null): array
    {
        try {
            if ($photo && $photo->getSize() > 0) {
                $systemDirectories = DirectoryHelper::getSystemDirectories();
                $thumbPath = $systemDirectories['THUMBS_DIR']."/$contactUid";
                FileHelper::generateImageThumbnail($photo->get(), $thumbPath);
            }

            $updated = Contact::query()
                ->where('uid', $contactUid)
                ->update([
                    'full_name' => $fullName,
                    'emails' => $emails,
                    'phone_numbers' => $phoneNumbers,
                    'socials' => $socials,
                    'birth_date' => $birthDate,
                    'origin' => $origin,
                    'notes' => $notes,
                ]);

            if (! $updated) {
                return ['success' => false, 'message' => 'Contact not found'];
            }

            return ['success' => true, 'message' => 'Contact updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('contacts')->error('Contact update failed', [
                'method' => 'updateContact()',
                'args' => compact('contactUid', 'fullName', 'emails', 'phoneNumbers', 'socials', 'birthDate', 'origin', 'notes', 'photo'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update contact'];
        }
    }

    public static function moveContact(string $contactUid, string $newCategoryUid): array
    {
        try {
            $categoryId = CategoryService::getCategoryIdByUid($newCategoryUid);

            $updated = Contact::query()
                ->where('uid', $contactUid)
                ->update([
                    'category_id' => $categoryId,
                ]);

            if (! $updated) {
                return ['success' => false, 'message' => 'Contact not found'];
            }

            return ['success' => true, 'message' => 'Contact moved successfully'];
        } catch (Throwable $exception) {
            Log::channel('contacts')->error('Contact move failed', [
                'method' => 'moveContact()',
                'args' => compact('contactUid', 'newCategoryUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to move contact'];
        }
    }

    public static function deleteContact(string $contactUid): array
    {
        try {
            $contact = Contact::where('uid', $contactUid)->delete();

            if (! $contact) {
                return ['success' => false, 'message' => 'Contact not found'];
            }

            return ['success' => true, 'message' => 'Contact deleted successfully'];
        } catch (Throwable $exception) {
            Log::channel('contacts')->error('Contact delete failed', [
                'method' => 'deleteContact()',
                'args' => compact('contactUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete contact'];
        }
    }
}
