package vn.chamtrang.common;
import java.sql.*;
import java.util.UUID;
public final class Sql {
 private Sql(){}
 public static UUID uuid(ResultSet r,String field)throws SQLException{return r.getObject(field,UUID.class);}
 public static String time(ResultSet r,String field)throws SQLException{Timestamp t=r.getTimestamp(field);return t==null?null:t.toInstant().toString();}
}
