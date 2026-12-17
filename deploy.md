```powershell
$location = "malaysiawest"
$resourceGroup = "GambitD"
$registry = "gambitacr171225"
$plan = "asp-gambit"
$app = "gambit-web-171225"

# Register the provider once for the active subscription; requires registration permission.
az provider register --namespace Microsoft.ContainerRegistry --wait

az acr create --resource-group $resourceGroup --name $registry --location $location --sku Basic --admin-enabled false

# Jalankan dari root repository. ACR cloud build tidak mendukung Malaysia West, jadi build lokal lalu push.
docker build --tag "$registry.azurecr.io/gambit:latest" --file server/Dockerfile .
az acr login --name $registry
docker push "$registry.azurecr.io/gambit:latest"

az appservice plan create --resource-group $resourceGroup --name $plan --location $location --is-linux --sku B1
az webapp create --resource-group $resourceGroup --plan $plan --name $app

# Izinkan Web App menarik image dari ACR tanpa menyimpan password registry.
az webapp identity assign --resource-group $resourceGroup --name $app
$principalId = az webapp identity show --resource-group $resourceGroup --name $app --query principalId --output tsv
$registryId = az acr show --resource-group $resourceGroup --name $registry --query id --output tsv
az role assignment create --assignee $principalId --scope $registryId --role AcrPull
az acr config authentication-as-arm update --registry $registry --status Enabled
az webapp config set --resource-group $resourceGroup --name $app `
  --generic-configurations '{\"acrUseManagedIdentityCreds\": true}'
az webapp config container set --resource-group $resourceGroup --name $app `
  --container-image-name "$registry.azurecr.io/gambit:latest" `
  --container-registry-url "https://$registry.azurecr.io"

# Before restarting, add DATABASE_URL, JWT_ACCESS_SECRET, and SESSION_SECRET
# under App Service > Settings > Environment variables. The server exits without them.
az webapp config appsettings set --resource-group $resourceGroup --name $app --settings `
  NODE_ENV=production PORT=5000 WEBSITES_PORT=5000 COOKIE_SECURE=true `
  "APP_ORIGIN=https://$app.azurewebsites.net"
az webapp restart --resource-group $resourceGroup --name $app
```