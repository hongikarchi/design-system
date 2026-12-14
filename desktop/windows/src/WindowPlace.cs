using System;
using System.Drawing;
using System.IO;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace DesignSystem.Desktop
{
    /// <summary>Where the window stood and how large it was, kept in window.json of the settings folder.</summary>
    internal sealed class WindowPlace
    {
        public int X { get; set; }
        public int Y { get; set; }
        public int Width { get; set; }
        public int Height { get; set; }
        public bool Maximized { get; set; }

        private static readonly string Kept = Path.Combine(Paths.Data, "window.json");
        private static bool wasMaximized;

        /// <summary>Puts the window where it was, or in the middle of the screen when that is no longer there.</summary>
        public static void Restore(Form form)
        {
            form.StartPosition = FormStartPosition.Manual;
            var place = Read();
            var bounds = place == null ? Rectangle.Empty : new Rectangle(place.X, place.Y, place.Width, place.Height);
            bool there = Array.Exists(Screen.AllScreens, (screen) =>
            {
                var seen = Rectangle.Intersect(screen.WorkingArea, bounds);
                return seen.Width >= 200 && seen.Height >= 100;
            });
            if (there) form.Bounds = bounds;
            else
            {
                var area = Screen.PrimaryScreen.WorkingArea;
                // The page counts in its own pixels, of which the screen's scale makes more: at 150 % a window of
                // 1480 would leave it 987, which is its narrow form.
                float scale = Scale();
                form.Size = new Size(Math.Min((int)(1480 * scale), area.Width - 40), Math.Min((int)(940 * scale), area.Height - 40));
                form.Location = new Point(area.X + (area.Width - form.Width) / 2, area.Y + (area.Height - form.Height) / 2);
            }
            wasMaximized = place?.Maximized == true;
            if (wasMaximized) form.WindowState = FormWindowState.Maximized;
            form.SizeChanged += (s, e) =>
            {
                if (form.WindowState != FormWindowState.Minimized)
                    wasMaximized = form.WindowState == FormWindowState.Maximized;
            };
        }

        private static float Scale()
        {
            using (var screen = Graphics.FromHwnd(IntPtr.Zero)) return screen.DpiX / 96f;
        }

        public static void Unminimize(Form form) =>
            form.WindowState = wasMaximized ? FormWindowState.Maximized : FormWindowState.Normal;

        public static void Keep(Form form)
        {
            var bounds = form.WindowState == FormWindowState.Normal ? form.Bounds : form.RestoreBounds;
            var place = new WindowPlace
            {
                X = bounds.X,
                Y = bounds.Y,
                Width = bounds.Width,
                Height = bounds.Height,
                Maximized = wasMaximized,
            };
            try
            {
                Directory.CreateDirectory(Paths.Data);
                File.WriteAllText(Kept, new JavaScriptSerializer().Serialize(place));
            }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException)
            {
                /* The window opens in the middle next time. */
            }
        }

        private static WindowPlace Read()
        {
            try
            {
                return File.Exists(Kept)
                    ? new JavaScriptSerializer().Deserialize<WindowPlace>(File.ReadAllText(Kept))
                    : null;
            }
            catch (Exception)
            {
                return null;
            }
        }
    }
}
