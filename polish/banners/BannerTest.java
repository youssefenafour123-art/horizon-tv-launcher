package com.horizon.launcher;
import java.awt.*; import java.awt.geom.*; import java.awt.image.BufferedImage; import java.io.File; import java.nio.file.*; import java.util.*; import javax.imageio.ImageIO;
/** Runs the TV's banner maker on a folder of originals (640x360 png) and puts before/after on one sheet: java … BannerTest folder out.png pkg pkg … */
class BannerTest {
    public static void main(String[] v) throws Exception {
        int n = v.length - 2, cols = 6, cw = 312, ch = 372; BufferedImage s = new BufferedImage(cols * cw + 20, (n + cols - 1) / cols * ch + 20, 1); Graphics2D g = s.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON); g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC); g.setColor(new Color(0x101a34)); g.fillRect(0, 0, 4000, 9000); long t = 0;
        for (int i = 0; i < n; i++) { String id = v[i + 2]; BufferedImage a = ImageIO.read(new File(v[0], id + ".png")), b = new BufferedImage(640, 360, 2); b.createGraphics().drawImage(a, 0, 0, 640, 360, null);
            int[] px = b.getRGB(0, 0, 640, 360, null, 0, 640); long z = System.nanoTime(); int[] o = Banner.card(id, px, 0xFF808080); t += System.nanoTime() - z;
            BufferedImage r = new BufferedImage(Banner.W, Banner.H, 2); r.setRGB(0, 0, Banner.W, Banner.H, o, 0, Banner.W);
            int x = 20 + i % cols * cw, y = 20 + i / cols * ch; g.translate(x, y); g.drawImage(a, 0, 0, 284, 160, null); g.translate(0, 172); g.drawImage(r, 0, 0, 284, 160, null); g.translate(-x, -y - 172); }
        ImageIO.write(s, "png", new File(v[1])); System.out.println("ms per card " + t / 1e6 / n); } }
