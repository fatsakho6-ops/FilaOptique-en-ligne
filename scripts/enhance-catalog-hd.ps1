<#
.SYNOPSIS
  Ameliore la nettete et upscale en haute definition (>= 960px) les visuels produits du catalogue Fila Optique
  lorsque les images sources sont trop petites.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\enhance-catalog-hd.ps1
#>
param(
  [string]$AssetsDir = (Join-Path $PSScriptRoot '..\public\assets'),
  [int]$MinWidthPx = 960
)

Add-Type -AssemblyName System.Drawing

$csharp = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class CatalogHdEnhancer {
  public static string EnhanceIfSmall(string path, int minWidth) {
    using (var srcRaw = new Bitmap(path)) {
      int w = srcRaw.Width;
      int h = srcRaw.Height;
      double scale = w < minWidth ? (double)minWidth / (double)w : 1.0;
      int nw = (int)Math.Round(w * scale);
      int nh = (int)Math.Round(h * scale);

      using (var resized = new Bitmap(nw, nh, PixelFormat.Format32bppArgb)) {
        using (var g = Graphics.FromImage(resized)) {
          g.CompositingQuality = CompositingQuality.HighQuality;
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.SmoothingMode = SmoothingMode.HighQuality;
          g.PixelOffsetMode = PixelOffsetMode.HighQuality;
          g.DrawImage(srcRaw, new Rectangle(0, 0, nw, nh), new Rectangle(0, 0, w, h), GraphicsUnit.Pixel);
        }

        // Subtle 3x3 unsharp mask (amount = 0.24) for crisp catalog frames without halos
        var rect = new Rectangle(0, 0, nw, nh);
        var srcData = resized.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int bytes = Math.Abs(srcData.Stride) * nh;
        byte[] srcBuf = new byte[bytes];
        byte[] dstBuf = new byte[bytes];
        Marshal.Copy(srcData.Scan0, srcBuf, 0, bytes);
        int stride = srcData.Stride;
        resized.UnlockBits(srcData);

        Buffer.BlockCopy(srcBuf, 0, dstBuf, 0, bytes);
        double amount = 0.24;

        for (int y = 1; y < nh - 1; y++) {
          int row = y * stride;
          for (int x = 1; x < nw - 1; x++) {
            int idx = row + x * 4;
            for (int c = 0; c < 3; c++) {
              int blur = (
                srcBuf[idx - stride - 4 + c] + srcBuf[idx - stride + c] + srcBuf[idx - stride + 4 + c] +
                srcBuf[idx - 4 + c] + srcBuf[idx + c] + srcBuf[idx + 4 + c] +
                srcBuf[idx + stride - 4 + c] + srcBuf[idx + stride + c] + srcBuf[idx + stride + 4 + c]
              ) / 9;
              int orig = srcBuf[idx + c];
              int val = (int)Math.Round(orig + amount * (orig - blur));
              if (val < 0) val = 0;
              if (val > 255) val = 255;
              dstBuf[idx + c] = (byte)val;
            }
          }
        }

        using (var finalBmp = new Bitmap(nw, nh, PixelFormat.Format32bppArgb)) {
          var dstData = finalBmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
          Marshal.Copy(dstBuf, 0, dstData.Scan0, bytes);
          finalBmp.UnlockBits(dstData);
          string tmpPath = path + ".hd.tmp.png";
          finalBmp.Save(tmpPath, ImageFormat.Png);
          return tmpPath + "|" + w + "x" + h + "->" + nw + "x" + nh;
        }
      }
    }
  }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$files = Get-ChildItem -Path $AssetsDir -Filter 'monture-*.png'
$count = 0
foreach ($f in $files) {
  $res = [CatalogHdEnhancer]::EnhanceIfSmall($f.FullName, $MinWidthPx)
  $parts = $res -split '\|'
  Move-Item -LiteralPath $parts[0] -Destination $f.FullName -Force
  Write-Output "$($f.Name): $($parts[1])"
  $count++
}
Write-Output "ENHANCED_TOTAL=$count"
