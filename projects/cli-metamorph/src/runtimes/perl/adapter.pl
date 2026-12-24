# The build appends a length-indexed module store after __END__. No site
# library, user startup file or dynamically loaded XS extension is needed.
BEGIN {
    open(my $store, '<:raw', $0) or die "module store";
    seek($store, -4, 2) or die;
    read($store, my $footer, 4) == 4 or die;
    my $len = unpack('N', $footer);
    seek($store, -4-$len, 2) or die;
    read($store, my $index, $len) == $len or die;
    my %entries;
    for (split /\n/, $index) {
        my ($file,$pos,$size) = split /\t/;
        $entries{$file} = [$pos,$size];
    }
    @INC = (sub {
        my $file = $_[1];
        my $entry = $entries{$file} or return;
        my ($pos,$size) = @$entry;
        seek($store, $pos, 0) or die;
        read($store, my $source, abs $size) == abs($size) or die;
        $source = Compress::Zlib::uncompress($source) if $size < 0;
        return \$source;
    });
    $Image::ExifTool::configFile = '';
    %Image::ExifTool::UserDefined = (
        'Image::ExifTool::XMP::Main' => {
            metamorph => { SubDirectory => { TagTable => 'Image::ExifTool::UserDefined::metamorph' } }
        }
    );
    %Image::ExifTool::UserDefined::metamorph = (
        GROUPS => { 0 => 'XMP', 1 => 'XMP-metamorph', 2 => 'Image' },
        NAMESPACE => { metamorph => '__CUSTOM_URI__' },
        WRITABLE => 'string', Custom => {}
    );
}
use strict;
use warnings;
use Compress::Zlib ();
use JSON::PP ();
use Digest::SHA ();
use MIME::Base64 ();
use Image::ExifTool ();
use Image::ExifTool::XMP ();

# Register the URI before the first XML packet is parsed. An unrelated
# namespace that happens to use our prefix must remain a distinct group.
Image::ExifTool::XMP::RegisterNamespace(\%Image::ExifTool::UserDefined::metamorph);

my ($mode, $hint) = @ARGV;
my $json = JSON::PP->new->utf8->max_depth(128);
binmode STDOUT;
binmode STDIN;
open(my $in, '<&=3') or die "media";
binmode $in;
my $et = Image::ExifTool->new;
$et->Options(Duplicates=>1, Unknown=>1, Struct=>1, LargeFileSupport=>1,
             Charset=>'UTF8', KeepUTC=>1, SaveFormat=>1, SavePath=>1, SaveBin=>1,
             LimitLongValues=>0, ExtractEmbedded=>0, NoDups=>0, SystemTags=>0);

sub to_bytes {
    my ($value) = @_;
    return [map { to_bytes($_) } @$value] if ref($value) eq 'ARRAY';
    return undef unless defined $value;
    utf8::encode($value) if utf8::is_utf8($value);
    return $value;
}

if ($mode eq 'write') {
    open(my $out, '>&=4') or die;
    binmode $out;
    local $/;
    my $changes = $json->decode(<STDIN>);
    for my $key (sort keys %$changes) {
        # Only the closed set of physical destinations in the native registry.
        die "tag" unless $key =~ /\A(?:IFD0|ExifIFD|GPS|XMP-(?:metamorph|tiff|exif|exifEX|dc|xmpRights|photoshop|aux)|IPTC|File):[A-Za-z0-9_-]+\z/;
        my $v = to_bytes($changes->{$key});
        # An unqualified LangAlt setter removes the other translations.
        my $target = $key =~ /^XMP-dc:(?:Title|Description|Rights)$/ ? "$key-x-default" : $key;
        my ($count, $err) = $et->SetNewValue($target, $v, Replace=>1, Type=>'ValueConv');
        die "set" if !$count or $err;
    }
    my $done = $et->WriteInfo($in,$out,$hint);
    close($out) or die;
    die "write" if !$done or $et->GetValue('Error') or $et->GetValue('Warning');
    print '{"ok":true}';
    exit 0;
}

if ($mode eq 'verify') {
    $et->Options(RequestTags=>['ImageDataHash'], ImageHashType=>'SHA256');
}
# A synthetic extension provides ExifTool's type hint without ever opening
# a caller-supplied name. The RAF was already bound to the inherited handle.
$et->ParseArguments($in);
$et->{FILENAME} = "media.$hint" if $mode ne 'export' && $hint && $hint =~ /\A[A-Za-z0-9]{1,16}\z/;

# Capture OOXML property names before ExifTool strips spaces and punctuation.
my (@custom,@tags,@warnings,@omissions);
my $max = 8*1024*1024;
read($in, my $magic, 4);
seek($in,0,0);
if ($magic =~ /^PK/) {
    require Image::ExifTool::OOXML;
    require Archive::Zip;
    my $found = \&Image::ExifTool::OOXML::FoundTag;
    my $contents = \&Archive::Zip::Archive::contents;
    my $read_chunk = \&Archive::Zip::Member::readChunk;
    my ($name,$total)=(undef,0);
    no warnings 'redefine';
    *Archive::Zip::Archive::contents = sub {
        my ($zip,$file) = @_;
        my $obj = ref($file) ? $file : $zip->memberNamed($file);
        return $contents->(@_) unless $obj;
        my $size = $obj->uncompressedSize;
        my $omit = sub {
            push @omissions, {source=>'zip',reason=>$_[0],declared_size_bytes=>0+$size}
                if @omissions < 256;
            return wantarray ? (undef,Archive::Zip::AZ_ERROR()) : undef;
        };
        return $omit->('unsupported_operation') if $obj->isEncrypted();
        if ($size > $max || $obj->compressedSize > $max+65536 || $size+$total > 2*$max) {
            return $omit->('resource_limit');
        }
        # Archive::Zip normally feeds the entire member to zlib in one
        # call. Bound each compressed input and check the actual expansion
        # before its contents() can concatenate a dishonest length.
        my $expanded = 0;
        local *Archive::Zip::Member::readChunk = sub {
            my ($ref,$status) = $read_chunk->($_[0],1024);
            my $n = length($$ref);
            $expanded += $n;
            $total += $n;
            if ($expanded > $size || $total > 2*$max) {
                $omit->($total > 2*$max ? 'resource_limit' : 'invalid_metadata');
                my $empty = '';
                return (\$empty,Archive::Zip::AZ_ERROR());
            }
            return ($ref,$status);
        };
        return $contents->(@_);
    };
    *Image::ExifTool::OOXML::FoundTag = sub ($$$$;$) {
        my (undef,undef,$path,$v) = @_;
        my $last = $path->[-1] // '';
        if ($last eq 'name') {
            $name = Image::ExifTool::XMP::UnescapeXML($v);
        } elsif (defined $name && $last =~ /^vt:(\w+)$/ && grep {$_ eq 'property'} @$path) {
            push @custom, {name=>string_value($name), type=>$1,
                value=>string_value(Image::ExifTool::XMP::UnescapeXML($v))};
            undef $name;
        }
        return $found->(@_);
    };
}
$et->ExtractInfo();
my $export = 0;
my $size = 0;

sub string_value {
    my ($v) = @_;
    my $s = "$v";
    return $s if utf8::is_utf8($s);
    return $s if utf8::decode($s);
    return {encoding=>'base64', bytes=>MIME::Base64::encode_base64($v,'')};
}

sub clean {
    my ($value, $depth) = @_;
    die "depth" if $depth > 100;
    return undef unless defined $value;
    if (ref($value) eq 'SCALAR') {
        my $bytes = $$value;
        return {size_bytes=>0+$1,binary=>JSON::PP::true} if $bytes =~ /\ABinary data (\d+) bytes\z/;
        my $d = {size_bytes=>length($bytes), binary=>JSON::PP::true, sha256=>Digest::SHA::sha256_hex($bytes)};
        $d->{mime_type} = 'image/jpeg' if $bytes =~ /^\xff\xd8\xff/;
        $d->{mime_type} = 'image/png' if $bytes =~ /^\x89PNG\r\n\x1a\n/;
        return $d;
    }
    if (ref($value) eq 'ARRAY') {
        return [map {clean($_,$depth+1)} @$value];
    }
    if (ref($value) eq 'HASH') {
        return {map { string_value($_) => clean($$value{$_},$depth+1) } keys %$value};
    }
    return string_value($value);
}

for my $key ($et->GetFoundTags('File')) {
    my $name = Image::ExifTool::GetTagName($key);
    my $group = $et->GetGroup($key,1);
    my $family = $et->GetGroup($key,0);
    if ($name eq 'Warning' or $name eq 'Error') {
        my $v = $et->GetValue($key);
        # Valid PNG ordering. The native scanner also consumes these chunks.
        next if $v =~ /^\[minor\] Text\/EXIF chunk\(s\) found after PNG IDAT/;
        # An opaque JPEG segment is not structural damage. The native
        # verifier requires the bytes of such segments to remain unchanged.
        if ($v =~ /^\[minor\] Unknown APP\d+ .* segment$/) {
            push @warnings, 'unknown_segment' unless grep {$_ eq 'unknown_segment'} @warnings;
            next;
        }
        my $code = $v =~ /Unknown file type|File is empty|Entire file is binary zeros|File format error/ ?
                   'unknown_format' : 'invalid_metadata';
        push @warnings, $code unless grep {$_ eq $code} @warnings;
        next;
    }
    next if $group eq 'System' or ($group eq 'ExifTool' and $name ne 'ImageDataHash');
    next if $name eq 'ExifToolVersion';
    my ($id, $lang) = $et->GetTagID($key);
    my $raw = $et->GetValue($key,'Raw');
    my $val = $et->GetValue($key,'ValueConv');
    $raw = $val if $group eq 'Composite' || ref($val) eq 'SCALAR';
    if (!ref($raw) && defined($raw) &&
        $name =~ /^(Picture|CoverArt|ThumbnailImage|PreviewImage|PreviewPNG|JpgFromRaw|ICC_Profile|AttachmentData|OtherImage)$/) {
        my $bytes = $raw;
        $raw = \$bytes;
    }
    next unless defined $raw;
    if ($name =~ /^(ThumbnailImage|PreviewImage|PreviewPNG|JpgFromRaw)$/ && ref $raw eq 'SCALAR' &&
        $$raw =~ /^(?:\xff\xd8\xff|\x89PNG\r\n\x1a\n)/) {
        if ($mode eq 'export' and $export == $hint) {
            open(my $out, '>&=4') or die;
            binmode $out;
            print $out $$raw or die;
            close($out) or die;
            print '{"ok":true}';
            exit 0;
        }
        ++$export;
    }
    my $tag = {group=>string_value($group), family=>string_value($family),
               name=>string_value($name), id=>string_value($id)};
    $tag->{namespace_uri} = '__CUSTOM_URI__' if $group eq 'XMP-metamorph';
    $tag->{language} = string_value($lang) if defined $lang && length $lang;
    for my $n (3,5,6) {
        my $g = $et->GetGroup($key,$n);
        next if !defined($g) || $g eq '' || $g eq 'Main';
        my $field = {3=>'object',5=>'storage',6=>'format'}->{$n};
        $tag->{$field} = string_value($g);
    }
    if (!ref($raw) && length($raw) > $max) {
        push @omissions, {source=>"$group:$name",reason=>'resource_limit',size_bytes=>length($raw)};
        next;
    }
    $tag->{value} = clean($raw,0);
    if (defined $val and !ref($raw) and !ref($val) and "$raw" ne "$val") {
        $tag->{machine} = clean($val,0);
    }
    if ($name eq 'UserComment') {
        my $binary = $et->GetValue($key, 'Bin');
        $binary = $$binary if ref($binary) eq 'SCALAR';
        $tag->{encoding} = $1 if defined($binary) && $binary =~ /^(ASCII|UNICODE|JIS)/;
    }
    my $r = $et->GetValue($key, 'Rational');
    $tag->{rational} = string_value($r) if defined $r;
    if ($name eq 'ColorSpace') {
        my $print = $et->GetValue($key,'PrintConv');
        $tag->{label} = string_value($print) if defined $print && !ref $print;
    }
    my $encoded = $json->encode($tag);
    if (@tags >= 100000 || $size + length($encoded) > 23*1024*1024) {
        push @omissions, {source=>'exiftool',reason=>'resource_limit'};
        last;
    }
    $size += length($encoded)+1;
    push @tags, $encoded;
}
die "export" if $mode eq 'export';
print '{"tags":[', join(',',@tags), '],"document_custom":', $json->encode(\@custom),
      ',"warnings":', $json->encode(\@warnings),
      ',"omissions":', $json->encode(\@omissions), '}';
__END__
