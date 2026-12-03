import { Controller, Get, Query, Res, BadRequestException, BadGatewayException } from '@nestjs/common';
import type { Response } from 'express';
import { Readable } from 'stream';

const DEFAULT_EAS_APK_URL =
  'https://expo.dev/artifacts/eas/HWCzg0y3a5_fQ8lIKGqMTfaCX8QEAcl-ozX7f_jITfQ.apk';

@Controller('download')
export class DownloadController {
  @Get('Autoestimator.apk')
  async downloadApk(@Query('url') targetUrl: string | undefined, @Res() res: Response) {
    const sourceUrl = (targetUrl || DEFAULT_EAS_APK_URL).trim();

    let parsed: URL;
    try {
      parsed = new URL(sourceUrl);
    } catch {
      throw new BadRequestException('Invalid APK URL');
    }

    const allowedHosts = ['expo.dev', 'api.expo.dev', 'wf-artifacts.eascdn.net', 'assets.eascdn.net'];
    if (parsed.protocol !== 'https:' || !allowedHosts.includes(parsed.hostname)) {
      throw new BadRequestException('Only official Expo EAS artifact URLs are supported');
    }

    const upstream = await fetch(sourceUrl, { redirect: 'follow' });
    if (!upstream.ok || !upstream.body) {
      throw new BadGatewayException(`Failed to fetch APK artifact (${upstream.status})`);
    }

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="Autoestimator.apk"');
    res.setHeader('Cache-Control', 'public, max-age=300');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const nodeStream = Readable.fromWeb(upstream.body as any);
    nodeStream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    });
    nodeStream.pipe(res);
  }
}
