$docPath = "F:\11Soujanya\7th sem\AAI\Grantmanagement\data\raw\Sanctioned_External Funded Projects 2013-2024 updated.doc"

try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $doc = $word.Documents.Open($docPath, $false, $true)

    # Export Table 1
    $t1 = $doc.Tables.Item(1)
    $lines1 = @()
    for ($r = 1; $r -le $t1.Rows.Count; $r++) {
        $row = @()
        for ($c = 1; $c -le $t1.Columns.Count; $c++) {
            try {
                $val = $t1.Cell($r, $c).Range.Text -replace "[\r\n\x07]", " "
                $val = '"' + ($val.Trim() -replace '"', '""') + '"'
                $row += $val
            } catch { $row += '""' }
        }
        $lines1 += ($row -join ",")
    }
    $lines1 | Out-File -FilePath "F:\11Soujanya\7th sem\AAI\Grantmanagement\data\raw\Sanctioned_External_Funded_Projects_2013_2024_Summary.csv" -Encoding utf8

    # Export Table 2
    $t2 = $doc.Tables.Item(2)
    $lines2 = @()
    for ($r = 1; $r -le $t2.Rows.Count; $r++) {
        $row = @()
        for ($c = 1; $c -le $t2.Columns.Count; $c++) {
            try {
                $val = $t2.Cell($r, $c).Range.Text -replace "[\r\n\x07]", " "
                $val = '"' + ($val.Trim() -replace '"', '""') + '"'
                $row += $val
            } catch { $row += '""' }
        }
        $lines2 += ($row -join ",")
    }
    $lines2 | Out-File -FilePath "F:\11Soujanya\7th sem\AAI\Grantmanagement\data\raw\Sanctioned_External_Funded_Projects_2013_2024_Details.csv" -Encoding utf8

    Write-Host "Exported Table 1 (Summary: $($t1.Rows.Count) rows) and Table 2 (Details: $($t2.Rows.Count) rows)"
    $doc.Close()
    $word.Quit()
} catch {
    Write-Host "Error: $($_.Exception.Message)"
}
