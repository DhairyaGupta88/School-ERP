import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getUploadsDir } from '@/lib/db';
import { getCurrentSessionUser } from '@/lib/auth';

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

export async function POST(req: Request) {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const ext = path.extname(file.name).toLowerCase() || '.png';
    const safeExt = MIME_TYPES[ext] ? ext : '.png';
    const filename = `img-${Date.now()}-${Math.floor(Math.random() * 10000)}${safeExt}`;
    const uploadsDir = getUploadsDir();
    const filepath = path.join(uploadsDir, filename);

    fs.writeFileSync(filepath, buffer);

    return NextResponse.json({
      success: true,
      url: `/api/upload?file=${encodeURIComponent(filename)}`
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ success: false, error: 'Failed to save uploaded photo' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentSessionUser();
    if (!user) {
      return new NextResponse('Unauthorized', { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const filename = searchParams.get('file');
    if (!filename) {
      return new NextResponse('Missing file parameter', { status: 400 });
    }

    // Prevent path traversal
    const safeName = path.basename(filename);
    const uploadsDir = getUploadsDir();
    const filepath = path.join(uploadsDir, safeName);

    if (!fs.existsSync(filepath)) {
      return new NextResponse('File not found', { status: 404 });
    }

    const buffer = fs.readFileSync(filepath);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000'
      }
    });
  } catch (error) {
    return new NextResponse('Error reading file', { status: 500 });
  }
}
