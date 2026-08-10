import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Initializes the S3 Client for Cloudflare R2
 */
export const getR2Client = () => {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    
    if (!accountId || !accessKeyId || !secretAccessKey) {
        throw new Error("Missing Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)");
    }

    return new S3Client({
        region: "auto",
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
            accessKeyId,
            secretAccessKey,
        },
    });
};

/**
 * Generates a pre-signed URL for uploading a file to R2 directly from the browser.
 * @param key The file path/name to save in R2
 * @param contentType The MIME type of the file
 * @param expiresIn Time in seconds until the URL expires (default: 3600)
 */
export const generateUploadPresignedUrl = async (key: string, contentType: string, expiresIn: number = 3600) => {
    const s3 = getR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;

    if (!bucketName) {
        throw new Error("Missing R2_BUCKET_NAME");
    }

    const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        ContentType: contentType,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn });
    return signedUrl;
};

/**
 * Gets the public URL for an R2 object if a custom domain is configured.
 * Otherwise, generates a presigned download URL.
 */
export const getFileUrl = async (key: string, expiresIn: number = 3600) => {
    const publicUrl = process.env.R2_PUBLIC_URL || process.env.VITE_R2_PUBLIC_URL;
    
    // If a public domain/subdomain is mapped to the R2 bucket
    if (publicUrl) {
        const baseUrl = publicUrl.endsWith('/') ? publicUrl.slice(0, -1) : publicUrl;
        return `${baseUrl}/${key}`;
    }

    // Fallback to pre-signed download URL
    const s3 = getR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;
    if (!bucketName) {
        throw new Error("Missing R2_BUCKET_NAME");
    }

    const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
    });

    return await getSignedUrl(s3, command, { expiresIn });
};
