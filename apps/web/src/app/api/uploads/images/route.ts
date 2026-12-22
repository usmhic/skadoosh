import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { auth } from '@skaddosh/auth/server';
import { db, portfolioProfiles } from '@skaddosh/db';
import { uploadToStorage } from '@/lib/storage';

const MAX_SIZE_MB = parseInt(process.env.UPLOAD_MAX_SIZE_MB || '12', 10);
const MAX_SIZE = MAX_SIZE_MB * 1024 * 1024;

// Maps accepted MIME types to their canonical file extension.
// Extend here to allow new formats — the check below rejects everything else.
const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

/**
 * The browser-supplied MIME type is only a claim; check the file's leading bytes so a renamed
 * HTML or SVG file can't be stored and served as an image.
 */
function matchesSignature(bytes: Uint8Array, type: string) {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  switch (type) {
    case 'image/jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/png':
      return ascii(0, 8) === '\x89PNG\r\n\x1a\n';
    case 'image/webp':
      return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
    case 'image/heic':
    case 'image/heif':
      return ascii(4, 8) === 'ftyp';
    default:
      return false;
  }
}

/** One path segment: lowercase letters, digits, and dashes only (no dots, so no `..`). */
function sanitizeSegment(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file');
  const folder = sanitizeSegment(String(formData.get('folder') || 'portfolio'));

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file received.' }, { status: 400 });
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: 'Only JPEG, PNG, WEBP, HEIC or HEIF images allowed.' },
      { status: 400 },
    );
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: `Image is too large. Max size is ${MAX_SIZE_MB} MB.` },
      { status: 400 },
    );
  }

  const [profile] = await db
    .select({ username: portfolioProfiles.username })
    .from(portfolioProfiles)
    .where(eq(portfolioProfiles.userId, session.user.id))
    .limit(1);

  const buffer = new Uint8Array(await file.arrayBuffer());
  if (!matchesSignature(buffer, file.type)) {
    return NextResponse.json({ error: "That file isn't a valid image." }, { status: 400 });
  }

  // Upload URLs are public: key them by username or user id, never by name or email.
  const owner = sanitizeSegment(profile?.username || session.user.id);
  const month = new Date().toISOString().slice(0, 7);
  const key = `${owner || 'shared'}/${folder || 'portfolio'}/${month}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const url = await uploadToStorage(key, buffer, file.type);

  return NextResponse.json({ url, key });
}
