# UnhaTV — conexão pela própria TV

Módulo para TV Samsung com TizenBrew. A interface e o processamento de vídeo ficam no servidor próprio no Railway. As conexões com a API e os servidores de mídia da UniTV saem da própria TV, usando a internet dela.

## Abrir na TV

1. Atualize ou adicione o módulo GitHub `Rigapov/unhatv` no TizenBrew.
2. Feche completamente o TizenBrew e abra novamente, para iniciar o serviço novo.
3. Abra **UnhaTV**. A tela “Preparando sua conexão pela TV” deve abrir o player automaticamente.
4. Entre com sua conta UniTV no player. A tela de conta informa que a conexão usa a internet desta TV.

Se aparecer a versão antiga que abre diretamente o endereço do Railway, atualize a lista de módulos ou remova e adicione novamente `Rigapov/unhatv`. O endereço interno `127.0.0.1` se refere à própria TV; não exige computador ou emulador.

## Funcionamento

O TizenBrew executa `service.js` no Node da TV. O serviço escuta exclusivamente em `127.0.0.1:4174` e disponibiliza a interface do servidor próprio. `launcher.html` aguarda o serviço e abre essa interface local.

O serviço cria um vínculo WebSocket autenticado, exclusivo da sessão, com o backend. Requisições da API, verificações de mídia, playlists, segmentos, fontes de filmes e legendas são enviadas por esse vínculo e executadas pela TV. O backend continua responsável pela adaptação dos dados, IMDb, Tudum e FFmpeg. Se a TV desconectar, a sessão retorna um erro de reconexão; não troca automaticamente para a rede do servidor.

Somente destinos públicos são aceitos, com DNS validado na conexão. A API tem uma lista fixa de hosts. O serviço não aceita conexões da rede local nem desabilita verificação TLS. Tickets de vínculo são de uso único e validade curta; os dados binários têm controle de fluxo.

O token da UniTV permanece no backend. A TV guarda somente os cookies do site em `/home/owner/share/unhatv-cloud-session.json`, com permissão restrita, para retomar a sessão. A senha digitada não é gravada. Não há credenciais ou identidade pessoal neste repositório.

O vídeo passa pela TV, pelo backend e volta à TV. Isso utiliza upload da internet da TV; conversão de formatos continua usando os recursos do servidor. Uma versão futura pode evitar esse percurso adicional nos conteúdos reproduzidos diretamente pelo hardware da TV.

## Compatibilidade e validação

O serviço usa sintaxe ES5 e os módulos Node fornecidos pelo TizenBrew, incluindo sua implementação WebSocket para Node 4.4.3. Não requer instalação de dependências na TV. O backend precisa ter o transporte `/tv-relay` habilitado pela versão correspondente do servidor.

Os testes do backend verificam o vínculo, isolamento entre sessões, queda da TV, alternância segura de host, transferência de dados, legendas e o fluxo completo de login/canal com respostas simuladas. A compatibilidade TLS, o login real e a reprodução no modelo físico da TV precisam de validação nesse aparelho.
