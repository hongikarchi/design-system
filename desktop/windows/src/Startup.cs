using System;
using System.IO;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace DesignSystem.Desktop
{
    /// <summary>
    /// Whether the program starts with Windows (docs/SPEC.md, "Installing and running"): an entry of the person's own
    /// Run key, off until they turn it on in 설정, as AccountSwitch does. Started that way it opens in the tray only.
    /// Removing the program removes the entry (Program.cs). Kept in desktop.json of the settings folder too, with
    /// whether the person was told that closing the window keeps the program.
    /// </summary>
    internal sealed class Startup
    {
        private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        public const string Background = "--background";

        public bool Autostart { get; set; }
        public bool TrayHintShown { get; set; }
        /// <summary>
        /// Whether the page holds something the person has not saved (src/lib/program/unsaved.ts), as it said last; null
        /// before it ever said. Kept, since a program that starts in the tray has no page to ask.
        /// </summary>
        public bool? Unsaved { get; set; }
        /// <summary>The version the program last tried to put in place by itself: it tries each once.</summary>
        public string Tried { get; set; }
        /// <summary>When it came back as that version; null when that failed.</summary>
        public DateTime? UpdatedAt { get; set; }

        private static string File_ => Path.Combine(Paths.Data, "desktop.json");

        /// <summary>One entry per settings folder, so that a trial with its own leaves the person's alone.</summary>
        public static string RunValue => Paths.Data.Equals(Paths.DefaultData, StringComparison.OrdinalIgnoreCase)
            ? "DesignSystem"
            : "DesignSystem-" + Math.Abs(Paths.Data.ToLowerInvariant().GetHashCode());

        public static Startup Load()
        {
            try
            {
                if (File.Exists(File_))
                    return new JavaScriptSerializer().Deserialize<Startup>(File.ReadAllText(File_)) ?? new Startup();
            }
            catch (Exception error) when (error is IOException || error is ArgumentException || error is InvalidOperationException)
            {
                /* A damaged file is read as the defaults. */
            }
            return new Startup();
        }

        public void Save()
        {
            Directory.CreateDirectory(Paths.Data);
            File.WriteAllText(File_, new JavaScriptSerializer().Serialize(this));
        }

        /// <summary>Writes the Run entry as the setting says, for the program as it is started now.</summary>
        public void Apply()
        {
            using (var key = Registry.CurrentUser.CreateSubKey(RunKey))
            {
                if (key == null) return;
                if (Autostart) key.SetValue(RunValue, "\"" + Paths.Launcher + "\" " + Background);
                else if (key.GetValue(RunValue) != null) key.DeleteValue(RunValue, false);
            }
        }

        /// <summary>Takes the entry away, as the program is removed.</summary>
        public static void Remove()
        {
            using (var key = Registry.CurrentUser.OpenSubKey(RunKey, true))
                if (key?.GetValue(RunValue) != null) key.DeleteValue(RunValue, false);
        }
    }
}
