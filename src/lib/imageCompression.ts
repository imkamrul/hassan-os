export interface CompressedSiteImage {
  blob: Blob
  fileName: string
  capturedAt: string
  sizeBytes: number
}

/**
 * Compresses smartphone site photos (max 1280px, JPEG 0.78) and burns a
 * verification timestamp banner before uploading to Supabase Storage.
 */
export async function compressSitePhotoWithTimestamp(
  file: File,
  maxDimension = 1280,
  quality = 0.78
): Promise<CompressedSiteImage> {
  const capturedAt = new Date().toISOString()
  const readableStamp = new Date(capturedAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
    return {
      blob: file,
      fileName: file.name,
      capturedAt,
      sizeBytes: file.size,
    }
  }

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const targetW = Math.max(1, Math.round(bitmap.width * scale))
    const targetH = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')

    if (!ctx) {
      bitmap.close()
      return { blob: file, fileName: file.name, capturedAt, sizeBytes: file.size }
    }

    ctx.drawImage(bitmap, 0, 0, targetW, targetH)
    bitmap.close()

    // Stamp banner bottom-left
    const label = `Hassan Construction · ${readableStamp}`
    const fontSize = Math.max(12, Math.round(targetW * 0.018))
    ctx.font = `600 ${fontSize}px sans-serif`
    const textWidth = ctx.measureText(label).width
    const padX = 12
    const boxH = fontSize + 14

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    ctx.fillRect(10, targetH - boxH - 10, textWidth + padX * 2, boxH)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(label, 10 + padX, targetH - 18)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas compression returned empty blob.'))),
        'image/jpeg',
        quality
      )
    })

    const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_')
    return {
      blob,
      fileName: `${baseName}.jpg`,
      capturedAt,
      sizeBytes: blob.size,
    }
  } catch {
    return {
      blob: file,
      fileName: file.name,
      capturedAt,
      sizeBytes: file.size,
    }
  }
}
