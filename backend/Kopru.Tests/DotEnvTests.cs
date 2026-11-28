using Kopru.Api.Services;

namespace Kopru.Tests;

public class DotEnvTests
{
    [Fact]
    public void Loads_nearest_env_file_and_real_environment_wins()
    {
        var root = Path.Combine(Path.GetTempPath(), "kopru-dotenv-" + Guid.NewGuid().ToString("N"));
        var sub = Path.Combine(root, "backend", "api");
        Directory.CreateDirectory(sub);
        var a = "KOPRU_TEST_A_" + Guid.NewGuid().ToString("N")[..6];
        var b = "KOPRU_TEST_B_" + Guid.NewGuid().ToString("N")[..6];
        var empty = "KOPRU_TEST_E_" + Guid.NewGuid().ToString("N")[..6];
        File.WriteAllText(Path.Combine(root, ".env"), $"# comment\n{a}=\"quoted value\"\nexport {b}=from-file\n{empty}=\n");
        Environment.SetEnvironmentVariable(b, "from-env");
        try
        {
            var found = DotEnv.Load(sub);
            Assert.Equal(Path.Combine(root, ".env"), found);
            Assert.Equal("quoted value", Environment.GetEnvironmentVariable(a));
            Assert.Equal("from-env", Environment.GetEnvironmentVariable(b));
            Assert.Null(Environment.GetEnvironmentVariable(empty));
        }
        finally
        {
            foreach (var k in new[] { a, b, empty }) Environment.SetEnvironmentVariable(k, null);
            Directory.Delete(root, true);
        }
    }
}
