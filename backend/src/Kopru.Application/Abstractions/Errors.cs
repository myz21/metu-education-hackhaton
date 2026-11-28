namespace Kopru.Application.Abstractions;

public class NotFoundException(string message) : Exception(message);

/// <summary>İstek anlaşıldı ama işlenemedi (ör. işaret tanınamadı).</summary>
public class UnprocessableException(string message) : Exception(message);
