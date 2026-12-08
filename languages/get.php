<?php
//gzip prepare
if(preg_match('/gzip/',$_SERVER['HTTP_ACCEPT_ENCODING'] ?? '')){
	ob_start('ob_gzhandler');
}else{
	ob_start();
}
//add headers
header('Access-Control-Allow-Origin: *');
header('Content-Type: text/javascript');

echo checkAndreturn();
ob_flush();

	
function checkAndreturn(){
	if (isset($_GET['lang'])){
		$language = $_GET['lang'];
		if (preg_match("/^[0-9a-z\-]+$/i",$language)){
			return findLangFile($language);
		}
		else{
			return "?";
		}
	}else{
		return "?";
	}
}

function findLangFile($language){
	$aliases = [
		'en-uk' => 'en-gb',
		'en-us' => 'en',
		'id-id' => 'id',
		'zh-cn' => 'zh-hans',
		'zh-tw' => 'zh-hant',
	];
	$fileLanguage = $aliases[$language] ?? $language;
	$path = __DIR__ . '/' . $fileLanguage . '.json';
	if(!is_file($path)){
		return "?";
	}
	$langJson = file_get_contents($path);
	if($langJson === FALSE){
		return "?";
	}
	if($fileLanguage === 'en-gb' || $fileLanguage !== $language){
		$messages = json_decode($langJson, true);
		if(!is_array($messages)){
			return "?";
		}
		// Serve the British spelling overrides together with the common English messages.
		if($fileLanguage === 'en-gb'){
			$english = file_get_contents(__DIR__ . '/en.json');
			$baseMessages = $english === false ? null : json_decode($english, true);
			if(!is_array($baseMessages)){
				return "?";
			}
			$messages = array_replace($baseMessages, $messages);
		}
		// Clients validate the response language against the requested code.
		$messages['__language'] = $language;
		$langJson = json_encode($messages, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
	}
	$langHash = md5($langJson);
	if(isset($_SERVER['HTTP_IF_NONE_MATCH']) && $langHash == $_SERVER['HTTP_IF_NONE_MATCH']){
		header('Etag: '.$langHash, true, 304);
		return "";
	}else{
		header('Etag: '.$langHash);
		return $langJson;
	}
}

?>
