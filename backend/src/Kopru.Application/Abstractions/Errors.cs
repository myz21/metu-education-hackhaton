namespace Kopru.Application.Abstractions;

public class NotFoundException(string message) : Exception(message);

/// <summary>İstek anlaşıldı ama işlenemedi (ör. işaret tanınamadı).</summary>
public class UnprocessableException(string message) : Exception(message);

/// <summary>Giriş bilgileri yanlış ya da oturum yok.</summary>
public class UnauthorizedException(string message) : Exception(message);

/// <summary>Kullanıcı bu kaynağa erişemez (ör. öğrenci başka öğrencinin verisine).</summary>
public class ForbiddenException(string message) : Exception(message);
