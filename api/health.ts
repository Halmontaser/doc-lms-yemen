export default function handler(_req: any, res: any) {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'lms-yemen-api'
  });
}
