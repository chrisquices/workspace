// Lucide lock and lock-open icons. Source URLs and license terms are in license.txt.
export function createLockIcon(locked: boolean): Path2D {
    const icon = new Path2D(locked ? "M7 11V7a5 5 0 0 1 10 0v4" : "M7 11V7a5 5 0 0 1 9.9-1");
    icon.roundRect(3, 11, 18, 11, 2);
    return icon;
}
