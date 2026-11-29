# Derleme bağlamı repo kökü (docker-compose.yml): Ek Köprüsü seed dosyaları data/seed/ klasöründe, ML ile ortak.
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY backend/ backend/
COPY data/ data/
RUN dotnet publish backend/src/Kopru.Api -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:5000
EXPOSE 5000
ENTRYPOINT ["dotnet", "Kopru.Api.dll"]
