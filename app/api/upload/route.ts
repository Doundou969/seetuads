import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { requireMediaUploader } from "@/lib/permissions";

const ALLOWED_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/ogg",
  "audio/aac",
] as const;

type AllowedMimeType = (typeof ALLOWED_TYPES)[number];

const MAX_SIZE = 50 * 1024 * 1024;

const MIME_EXTENSIONS: Record<AllowedMimeType, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/aac": "aac",
};

function normalizeMimeType(mimeType: string): string {
  const normalized = mimeType.toLowerCase().split(";")[0].trim();

  const aliases: Record<string, string> = {
    "audio/mp3": "audio/mpeg",
    "audio/x-mp3": "audio/mpeg",
    "audio/x-wav": "audio/wav",
    "audio/wave": "audio/wav",
    "audio/x-m4a": "audio/mp4",
  };

  return aliases[normalized] || normalized;
}

function getExtension(filename: string): string {
  const cleanName = filename.split("?")[0].split("#")[0];
  const parts = cleanName.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() || "" : "";
}

function getMimeTypeFromFilename(filename: string): string {
  const extension = getExtension(filename);

  const mimeByExtension: Record<string, string> = {
    mp4: "video/mp4",
    m4v: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",

    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",

    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    wav: "audio/wav",
    wave: "audio/wav",
    ogg: "audio/ogg",
    oga: "audio/ogg",
    aac: "audio/aac",
  };

  return mimeByExtension[extension] || "";
}

function getSafeExtension(
  mimeType: AllowedMimeType,
  filename: string
): string {
  const uploadedExtension = getExtension(filename);

  const compatibleExtensions: Record<AllowedMimeType, string[]> = {
    "video/mp4": ["mp4", "m4v"],
    "video/webm": ["webm"],
    "video/quicktime": ["mov"],
    "image/jpeg": ["jpg", "jpeg"],
    "image/png": ["png"],
    "image/webp": ["webp"],
    "audio/mpeg": ["mp3"],
    "audio/mp4": ["m4a"],
    "audio/wav": ["wav", "wave"],
    "audio/ogg": ["ogg", "oga"],
    "audio/aac": ["aac"],
  };

  if (compatibleExtensions[mimeType].includes(uploadedExtension)) {
    return uploadedExtension;
  }

  return MIME_EXTENSIONS[mimeType];
}

function getFileType(mimeType: AllowedMimeType): "audio" | "video" | "image" {
  if (mimeType.startsWith("audio/")) return "audio";
  if (mimeType.startsWith("video/")) return "video";
  return "image";
}

export async function POST(req: Request) {
  try {
    await requireMediaUploader();

    const contentType = req.headers.get("content-type") || "";

    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        {
          success: false,
          error: "Le fichier doit être envoyé en multipart/form-data.",
        },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const uploaded = formData.get("file");

    if (!(uploaded instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          error: "Aucun fichier reçu avec le champ 'file'.",
        },
        { status: 400 }
      );
    }

    const file = uploaded;
    const normalizedMimeType = normalizeMimeType(file.type);
    const extensionMimeType = getMimeTypeFromFilename(file.name);

    const resolvedMimeType = (
      ALLOWED_TYPES as readonly string[]
    ).includes(normalizedMimeType)
      ? normalizedMimeType
      : extensionMimeType;

    if (
      !(ALLOWED_TYPES as readonly string[]).includes(resolvedMimeType)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            `Type non supporté : ${file.type || "inconnu"}. ` +
            "Formats autorisés : MP4, WebM, MOV, JPG, PNG, WebP, MP3, M4A, WAV, OGG et AAC.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Le fichier est vide.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: "Fichier trop volumineux. Taille maximale : 50 MB.",
        },
        { status: 400 }
      );
    }

    const mimeType = resolvedMimeType as AllowedMimeType;
    const extension = getSafeExtension(mimeType, file.name);
    const safeFilename = `${crypto.randomUUID()}.${extension}`;
    const fileType = getFileType(mimeType);

    console.log("Vercel Blob upload via connected OIDC store:", {
      filename: safeFilename,
      mimeType,
      fileType,
      size: file.size,
      hasStoreId: Boolean(process.env.BLOB_STORE_ID),
    });

    const blob = await put(safeFilename, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: mimeType,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    console.log("Vercel Blob upload successful:", {
      url: blob.url,
      pathname: blob.pathname,
    });

    return NextResponse.json({
      success: true,
      url: blob.url,
      name: blob.pathname,
      originalName: file.name,
      size: file.size,
      type: mimeType,
      mimeType,
      fileType,
    });
  } catch (error: unknown) {
    console.error("Upload error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Erreur inconnue",
      },
      { status: 500 }
    );
  }
}